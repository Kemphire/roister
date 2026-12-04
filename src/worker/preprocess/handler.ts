import { db } from "@db";
import { type CampaignStep, campaignSteps } from "@db/schema/campaign";
import {
	type Lead,
	type LeadInput,
	leadStepResults,
	leadsTable,
} from "@db/schema/leads";
import type { PreprocessJob } from "@server/lib/queue/types";
import { normalizeEmail } from "@worker/rules/email";
import { and, asc, eq, gte, inArray, isNull, lt, lte, sql } from "drizzle-orm";
import { env } from "../config";
import { triggerCompanyFit } from "../fit/fanout";
import { logger } from "../logger";
import {
	aggregatePreprocessingResults,
	countUnfinishedBatches,
	findOrCreateBatch,
	hasFailedBatches,
	markBatchCompleted,
	markBatchFailed,
	markBatchProcessing,
} from "../repo/batches";
import { syncStepCounters } from "../repo/steps";
import { cleanCompanyName, cleanPersonName } from "./rules/clean";
import { findDuplicateEmails } from "./rules/duplicates";
import { evaluateLead, type PreprocessEvaluation } from "./rules/pipeline";
import {
	completePreprocessingStep,
	ensurePreprocessingStep,
	failPreprocessingStep,
	startPreprocessingStep,
} from "./step-state";

type DroppedEvaluation = Exclude<PreprocessEvaluation, { verdict: "ok" }>;

export async function handlePreprocess(job: PreprocessJob): Promise<void> {
	const { campaignId } = job;

	await ensurePreprocessingStep(campaignId);

	// Avoid inflating `attempt` on every batch message: only the first message
	// of a (re)run moves the step out of "pending".
	const [step]: CampaignStep[] = await db
		.select()
		.from(campaignSteps)
		.where(
			and(
				eq(campaignSteps.campaignId, campaignId),
				eq(campaignSteps.stepKey, "preprocessing"),
			),
		)
		.limit(1);
	if (!step) {
		throw new Error(`preprocessing step not found: campaignId=${campaignId}`);
	}
	if (step.status === "pending") {
		await startPreprocessingStep(campaignId);
	}

	const batchSize = env.leadBatchSize;
	const batchNo = Math.floor((job.fromRow - 1) / batchSize) + 1;

	const batch = await findOrCreateBatch({
		campaignId,
		stepKey: "preprocessing",
		fromRow: job.fromRow,
		toRow: job.toRow,
		batchNo,
	});

	if (batch.status === "completed") {
		logger.info(
			{ campaignId, batchNo, fromRow: job.fromRow, toRow: job.toRow },
			"preprocessing batch already completed",
		);
		// Trigger retry on redelivery (self-guarding): a failed fan-out after
		// step completion must not leave company_fit pending forever.
		return void (await triggerCompanyFit(campaignId));
	}

	try {
		await markBatchProcessing(batch.id);

		// Re-runs skip already-pruned leads, making redelivery idempotent.
		const leads: Lead[] = await db
			.select()
			.from(leadsTable)
			.where(
				and(
					eq(leadsTable.campaignId, campaignId),
					gte(leadsTable.rowNum, job.fromRow),
					lte(leadsTable.rowNum, job.toRow),
					eq(leadsTable.status, "pending"),
					isNull(leadsTable.deletedAt),
				),
			)
			.orderBy(asc(leadsTable.rowNum));

		logger.info(
			{
				campaignId,
				fromRow: job.fromRow,
				toRow: job.toRow,
				batchNo,
				leadCount: leads.length,
			},
			"preprocessing batch started",
		);

		// Cross-batch duplicate check: emails from earlier rows that match this
		// batch's leads were seen first (by rowNum) and win the keep-first rule.
		let seenEmails: string[] = [];
		if (leads.length > 0) {
			const normalizedEmails = leads.map((lead) => normalizeEmail(lead.email));
			const seenRows = await db
				.select({ email: sql<string>`lower(${leadsTable.email})`.as("email") })
				.from(leadsTable)
				.where(
					and(
						eq(leadsTable.campaignId, campaignId),
						lt(leadsTable.rowNum, job.fromRow),
						inArray(sql`lower(${leadsTable.email})`, normalizedEmails),
					),
				);
			// The query already returns lowercase; normalize defensively anyway.
			seenEmails = seenRows.map((row) => normalizeEmail(row.email));
		}

		const duplicateEmails = new Set(
			findDuplicateEmails(
				leads.map((lead) => ({ rowNum: lead.rowNum, email: lead.email })),
				seenEmails,
			),
		);

		const dropped: Array<{ lead: Lead; evaluation: DroppedEvaluation }> = [];
		const survivors: Lead[] = [];
		for (const lead of leads) {
			const normalized = normalizeEmail(lead.email);

			const evaluation = evaluateLead(
				{ email: lead.email },
				duplicateEmails.has(normalized) ? [normalized] : [],
			);

			if (evaluation.verdict === "ok") {
				survivors.push(lead);
			} else {
				dropped.push({ lead, evaluation });
			}
		}

		await db.transaction(async (tx) => {
			for (const { lead, evaluation } of dropped) {
				await tx
					.insert(leadStepResults)
					.values({
						campaignId,
						leadId: lead.id,
						stepKey: "preprocessing",
						status: "dropped",
						verdict: evaluation.verdict,
						reason: evaluation.reason,
						processedAt: new Date(),
					})
					.onConflictDoUpdate({
						target: [
							leadStepResults.campaignId,
							leadStepResults.stepKey,
							leadStepResults.leadId,
						],
						set: {
							status: "dropped",
							verdict: evaluation.verdict,
							reason: evaluation.reason,
							processedAt: new Date(),
							updatedAt: new Date(),
						},
					});
			}

			if (dropped.length > 0) {
				await tx
					.update(leadsTable)
					.set({ status: "pruned", updatedAt: new Date() })
					.where(
						inArray(
							leadsTable.id,
							dropped.map(({ lead }) => lead.id),
						),
					);
			}

			for (const lead of survivors) {
				const cleaned = cleanPersonName(lead.firstName);
				const patch: Partial<LeadInput> = {
					// Spec says clean never returns empty; guard anyway.
					firstName: cleaned.trim() ? cleaned : lead.firstName.trim(),
					updatedAt: new Date(),
				};
				if (lead.organization !== null) {
					patch.organization = cleanCompanyName(lead.organization);
				}
				await tx
					.update(leadsTable)
					.set(patch)
					.where(eq(leadsTable.id, lead.id));
			}
		});

		await markBatchCompleted(batch.id);

		// Live progress: reflect this batch's evaluated leads on the step row
		// immediately; completePreprocessingStep writes the final values below.
		await syncStepCounters(campaignId, "preprocessing");

		logger.info(
			{
				campaignId,
				batchNo,
				fromRow: job.fromRow,
				toRow: job.toRow,
				dropped: dropped.length,
				survivors: survivors.length,
			},
			"preprocessing batch completed",
		);

		// Included in the failure window: if this is the last batch and the
		// completion check fails, a redelivery must re-run it (it would otherwise
		// return early on the "completed" batch check above and hang the step).
		const unfinished = await countUnfinishedBatches(batch.campaignStepId);
		if (unfinished === 0) {
			if (await hasFailedBatches(batch.campaignStepId)) {
				await failPreprocessingStep(
					campaignId,
					"one or more preprocessing batches failed",
				);
			} else {
				const agg = await aggregatePreprocessingResults(campaignId);
				await completePreprocessingStep(
					campaignId,
					{
						total: agg.total,
						processed: agg.processed,
						passed: agg.passed,
						dropped: agg.dropped,
					},
					agg.droppedReasons,
				);
				logger.info({ campaignId, ...agg }, "preprocessing step completed");

				// Preprocessing done → company_fit once prompt_gen is done too.
				await triggerCompanyFit(campaignId);
			}
		}
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);

		try {
			await markBatchFailed(batch.id, message);
		} catch (batchError) {
			logger.error(
				{ campaignId, batchNo, err: batchError },
				"failed to mark preprocessing batch as failed",
			);
		}

		logger.error(
			{ campaignId, batchNo, err: error },
			"preprocessing batch failed",
		);
		throw error;
	}
}
