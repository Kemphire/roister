import { db } from "@db";
import { type CampaignStep, campaignSteps } from "@db/schema/campaign";
import { type Lead, leadStepResults, leadsTable } from "@db/schema/leads";
import type { PostFitCheckJob } from "@server/lib/queue/types";
import { and, asc, eq, gte, inArray, isNull, lte } from "drizzle-orm";
import { env } from "../config";
import { logger } from "../logger";
import {
	countUnfinishedBatches,
	findOrCreateBatch,
	hasFailedBatches,
	markBatchCompleted,
	markBatchFailed,
	markBatchProcessing,
} from "../repo/batches";
import { syncStepCounters } from "../repo/steps";
import { evaluatePostFitLead, type PostFitEvaluation } from "./evaluate";
import { triggerPostFitCheck } from "./fanout";
import { aggregatePostFitResults } from "./repo";
import {
	completePostFitStep,
	ensurePostFitStep,
	failPostFitStep,
	startPostFitStep,
} from "./step-state";

type DroppedEvaluation = Exclude<PostFitEvaluation, { verdict: "ok" }>;

export async function handlePostFitCheck(job: PostFitCheckJob): Promise<void> {
	const { campaignId } = job;

	await ensurePostFitStep(campaignId);

	// Avoid inflating `attempt` on every batch message: only the first message
	// of a (re)run moves the step out of "pending".
	const [step]: CampaignStep[] = await db
		.select()
		.from(campaignSteps)
		.where(
			and(
				eq(campaignSteps.campaignId, campaignId),
				eq(campaignSteps.stepKey, "post_fit_check"),
			),
		)
		.limit(1);
	if (!step) {
		throw new Error(`post_fit_check step not found: campaignId=${campaignId}`);
	}
	if (step.status === "pending") {
		await startPostFitStep(campaignId);
	}

	const batchSize = env.leadBatchSize;
	const batchNo = Math.floor((job.fromRow - 1) / batchSize) + 1;

	const batch = await findOrCreateBatch({
		campaignId,
		stepKey: "post_fit_check",
		fromRow: job.fromRow,
		toRow: job.toRow,
		batchNo,
	});

	if (batch.status === "completed") {
		logger.info(
			{ campaignId, batchNo, fromRow: job.fromRow, toRow: job.toRow },
			"post fit check batch already completed",
		);
		// Trigger retry on redelivery (self-guarding): a failed fan-out after
		// step completion must not leave post_fit_check pending forever.
		return void (await triggerPostFitCheck(campaignId));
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
					eq(leadsTable.titleFit, true),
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
			"post fit check batch started",
		);

		const dropped: Array<{ lead: Lead; evaluation: DroppedEvaluation }> = [];
		for (const lead of leads) {
			const companyWebsite =
				lead.metadata?.extra?.company_website?.trim() || undefined;

			const evaluation = evaluatePostFitLead({
				email: lead.email,
				companyWebsite,
			});
			if (evaluation.verdict !== "ok") {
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
						stepKey: "post_fit_check",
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
		});

		await markBatchCompleted(batch.id);

		// Live progress: reflect this batch's evaluated leads on the step row
		// immediately; completePostFitStep writes the final values below.
		await syncStepCounters(campaignId, "post_fit_check");

		logger.info(
			{
				campaignId,
				batchNo,
				fromRow: job.fromRow,
				toRow: job.toRow,
				dropped: dropped.length,
				survivors: leads.length - dropped.length,
			},
			"post fit check batch completed",
		);

		// Included in the failure window: if this is the last batch and the
		// completion check fails, a redelivery must re-run it (it would otherwise
		// return early on the "completed" batch check above and hang the step).
		const unfinished = await countUnfinishedBatches(batch.campaignStepId);
		if (unfinished === 0) {
			if (await hasFailedBatches(batch.campaignStepId)) {
				await failPostFitStep(
					campaignId,
					"one or more post_fit_check batches failed",
				);
			} else {
				const agg = await aggregatePostFitResults(campaignId);
				await completePostFitStep(
					campaignId,
					{
						total: agg.total,
						processed: agg.processed,
						passed: agg.passed,
						dropped: agg.dropped,
					},
					agg.droppedReasons,
				);
				logger.info({ campaignId, ...agg }, "post fit check step completed");
			}
		}
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);

		try {
			await markBatchFailed(batch.id, message);
		} catch (batchError) {
			logger.error(
				{ campaignId, batchNo, err: batchError },
				"failed to mark post fit check batch as failed",
			);
		}

		logger.error(
			{
				campaignId,
				batchNo,
				fromRow: job.fromRow,
				toRow: job.toRow,
				err: error,
			},
			"post fit check batch failed",
		);
		throw error;
	}
}
