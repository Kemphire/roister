import { type FitCheckLead, runFitCheckWithRateLimit } from "@ai/fit-check";
import { db } from "@db";
import {
	type CampaignStep,
	campaignSteps,
	type FitBatchMetadata,
	stepBatches,
} from "@db/schema/campaign";
import { type LeadInput, leadStepResults, leadsTable } from "@db/schema/leads";
import { publishTitleFit } from "@server/lib/queue";
import { and, asc, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { env } from "../config";
import { logger } from "../logger";
import { triggerPostFitCheck } from "../post-fit/fanout";
import {
	countUnfinishedBatches,
	findOrCreateBatch,
	hasFailedBatches,
	markBatchCompleted,
	markBatchFailed,
	markBatchProcessing,
} from "../repo/batches";
import { aggregateFitStep } from "../repo/fit";
import { getActivePrompt } from "../repo/prompts";
import {
	ensureStep,
	markStepCompleted,
	markStepFailed,
	markStepProcessing,
	syncStepCounters,
} from "../repo/steps";

export type FitStepConfig = {
	stepKey: "company_fit" | "title_fit";
	/** Leads column that receives the verdict (tri-state boolean). */
	fitColumn: "companyFit" | "titleFit";
	/** Eligibility filter, combined with campaignId + rowNum range + not deleted. */
	eligibility: ReturnType<typeof eq>;
};

/**
 * One batch = one decision-model request covering every eligible lead in the
 * row range. Mirrors the preprocessing batch flow: step ensure/start, batch
 * bookkeeping, idempotent persistence, step-level completion check.
 */
export async function handleFitBatch(
	job: { campaignId: string; fromRow: number; toRow: number },
	config: FitStepConfig,
): Promise<void> {
	const { campaignId, fromRow, toRow } = job;
	const { stepKey, fitColumn, eligibility } = config;

	await ensureStep(campaignId, stepKey);

	// Avoid inflating `attempt` on every batch message: only the first message
	// of a (re)run moves the step out of "pending".
	const [step]: CampaignStep[] = await db
		.select()
		.from(campaignSteps)
		.where(
			and(
				eq(campaignSteps.campaignId, campaignId),
				eq(campaignSteps.stepKey, stepKey),
			),
		)
		.limit(1);
	if (!step) {
		throw new Error(
			`fit step not found: campaignId=${campaignId} stepKey=${stepKey}`,
		);
	}
	if (step.status === "pending") {
		await markStepProcessing(campaignId, stepKey);
	}

	const batchSize = env.leadBatchSize;
	const batchNo = Math.floor((fromRow - 1) / batchSize) + 1;

	const batch = await findOrCreateBatch({
		campaignId,
		stepKey,
		fromRow,
		toRow,
		batchNo,
	});

	// A completed batch never re-runs the model call. A completed company_fit
	// batch still owes its title_fit chain publish (idempotent); a completed
	// title_fit batch still owes its post_fit_check trigger (idempotent).
	if (batch.status === "completed") {
		if (stepKey === "company_fit") {
			await publishTitleFit({ campaignId, fromRow, toRow });
		} else {
			await triggerPostFitCheck(campaignId);
		}
		return;
	}

	try {
		await markBatchProcessing(batch.id);

		const leads = await db
			.select()
			.from(leadsTable)
			.where(
				and(
					eq(leadsTable.campaignId, campaignId),
					gte(leadsTable.rowNum, fromRow),
					lte(leadsTable.rowNum, toRow),
					eligibility,
					isNull(leadsTable.deletedAt),
				),
			)
			.orderBy(asc(leadsTable.rowNum));

		logger.info(
			{
				campaignId,
				stepKey,
				batchNo,
				fromRow,
				toRow,
				leadCount: leads.length,
			},
			"fit batch started",
		);

		// Both dependency steps are completed by the time these messages run,
		// so the active prompt must exist. Missing prompts indicate corruption.
		const prompt = await getActivePrompt(campaignId, stepKey);
		if (!prompt) {
			throw new Error(`no active ${stepKey} prompt: campaignId=${campaignId}`);
		}

		const fitLeads: FitCheckLead[] = leads.map((lead) => ({
			rowNum: lead.rowNum,
			fullName: lead.fullName,
			title: lead.title,
			organization: lead.organization,
			extra: lead.metadata?.extra,
		}));

		const result = await runFitCheckWithRateLimit({
			prompt: prompt.content,
			leads: fitLeads,
			limits: {
				tpmLimit: env.fitCheckTpmLimit,
				rpmLimit: env.fitCheckRpmLimit,
			},
		});

		const now = new Date();
		await db.transaction(async (tx) => {
			for (const lead of leads) {
				const verdict = result.verdicts.get(lead.rowNum);

				if (verdict === "fit" || verdict === "no_fit") {
					await tx
						.insert(leadStepResults)
						.values({
							campaignId,
							leadId: lead.id,
							stepKey,
							status: "passed",
							verdict,
							promptId: prompt.id,
							processedAt: now,
						})
						.onConflictDoUpdate({
							target: [
								leadStepResults.campaignId,
								leadStepResults.stepKey,
								leadStepResults.leadId,
							],
							set: {
								status: "passed",
								verdict,
								promptId: prompt.id,
								processedAt: now,
								updatedAt: now,
							},
						});

					// Tri-state column: fit -> true, no_fit -> false. Failed leads
					// keep null so they can be re-evaluated later.
					const patch: Partial<LeadInput> = { updatedAt: now };
					if (fitColumn === "companyFit") {
						patch.companyFit = verdict === "fit";
					} else {
						patch.titleFit = verdict === "fit";
					}
					await tx
						.update(leadsTable)
						.set(patch)
						.where(eq(leadsTable.id, lead.id));
				} else {
					// The API returns exactly one answer per question, so a missing
					// verdict should not happen; record it defensively as failed.
					await tx
						.insert(leadStepResults)
						.values({
							campaignId,
							leadId: lead.id,
							stepKey,
							status: "failed",
							verdict: "failed",
							promptId: prompt.id,
							reason: "missing_verdict",
						})
						.onConflictDoUpdate({
							target: [
								leadStepResults.campaignId,
								leadStepResults.stepKey,
								leadStepResults.leadId,
							],
							set: {
								status: "failed",
								verdict: "failed",
								reason: "missing_verdict",
								updatedAt: now,
							},
						});
				}
			}

			const metadata: FitBatchMetadata = {
				model: result.usage.model,
				usage: {
					inputTokens: result.usage.inputTokens,
					outputTokens: result.usage.outputTokens,
					totalTokens: result.usage.totalTokens,
				},
				costUsd: result.usage.costUsd,
				durationMs: result.usage.durationMs,
			};
			await tx
				.update(stepBatches)
				.set({
					metadata: sql`coalesce(${stepBatches.metadata}, '{}'::jsonb) || ${JSON.stringify(metadata)}::jsonb`,
					updatedAt: now,
				})
				.where(eq(stepBatches.id, batch.id));
		});

		await markBatchCompleted(batch.id);

		// Live progress: reflect this batch's evaluated leads on the step row
		// immediately; markStepCompleted writes the final values below. For
		// title_fit this also resyncs the total (see syncStepCounters).
		await syncStepCounters(campaignId, stepKey);

		logger.info(
			{
				campaignId,
				stepKey,
				batchNo,
				fromRow,
				toRow,
				fit: [...result.verdicts.values()].filter((v) => v === "fit").length,
				noFit: [...result.verdicts.values()].filter((v) => v === "no_fit")
					.length,
				usage: result.usage,
			},
			"fit batch completed",
		);

		// company_fit batch done → run title_fit over the same row range. The
		// title_fit handler re-filters the range to leads with companyFit = true.
		if (stepKey === "company_fit") {
			await publishTitleFit({ campaignId, fromRow, toRow });
		}

		// Included in the failure window: if this is the last batch and the
		// completion check fails, a redelivery must re-run it (it would otherwise
		// return early on the "completed" batch check above and hang the step).
		const unfinished = await countUnfinishedBatches(batch.campaignStepId);
		if (unfinished === 0) {
			if (await hasFailedBatches(batch.campaignStepId)) {
				await markStepFailed(
					campaignId,
					stepKey,
					`one or more ${stepKey} batches failed`,
				);
			} else {
				const agg = await aggregateFitStep(campaignId, stepKey);
				await markStepCompleted(
					campaignId,
					stepKey,
					{
						total: agg.total,
						processed: agg.processed,
						passed: agg.passed,
						dropped: agg.dropped,
					},
					agg.metadata,
				);
				logger.info(
					{
						campaignId,
						stepKey,
						total: agg.total,
						processed: agg.processed,
						passed: agg.passed,
						dropped: agg.dropped,
					},
					"fit step completed",
				);

				// title_fit done → run the email-rule prune over its survivors.
				if (stepKey === "title_fit") {
					await triggerPostFitCheck(campaignId);
				}
			}
		}
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);

		try {
			await markBatchFailed(batch.id, message);
		} catch (batchError) {
			logger.error(
				{ campaignId, stepKey, batchNo, err: batchError },
				"failed to mark fit batch as failed",
			);
		}

		logger.error(
			{ campaignId, stepKey, batchNo, fromRow, toRow, err: error },
			"fit batch failed",
		);
		throw error;
	}
}
