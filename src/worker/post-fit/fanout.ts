import { db } from "@db";
import { campaignSteps } from "@db/schema/campaign";
import { leadsTable } from "@db/schema/leads";
import { publishPostFitCheck } from "@server/lib/queue";
import { and, eq, inArray, isNull, max } from "drizzle-orm";
import { env } from "../config";
import { logger } from "../logger";
import { ensureStep, markStepCompleted, setStepTotal } from "../repo/steps";
import { countPostFitEligibleLeads } from "./repo";

/**
 * Runs post_fit_check once title_fit (and therefore company_fit) is done.
 * Called at the end of the title_fit step completion (and on its redelivery
 * path), so it must be safe to run any number of times: it fans out only when
 * title_fit is "completed" and the post_fit_check step is still "pending".
 *
 * Concurrent calls may both pass the pending check; duplicate fan-out messages
 * are deduped by the queue's idempotency keys.
 */
export async function triggerPostFitCheck(campaignId: string): Promise<void> {
	const steps = await db
		.select({ stepKey: campaignSteps.stepKey, status: campaignSteps.status })
		.from(campaignSteps)
		.where(
			and(
				eq(campaignSteps.campaignId, campaignId),
				inArray(campaignSteps.stepKey, ["title_fit", "post_fit_check"]),
			),
		);

	const statusByStep = new Map(
		steps.map((step) => [step.stepKey, step.status] as const),
	);
	if (statusByStep.get("title_fit") !== "completed") {
		return;
	}

	await ensureStep(campaignId, "post_fit_check");
	if ((statusByStep.get("post_fit_check") ?? "pending") !== "pending") {
		return;
	}

	const total = await countPostFitEligibleLeads(campaignId);
	if (total === 0) {
		// Nothing to check: complete the step so it doesn't hang pending.
		await markStepCompleted(campaignId, "post_fit_check", {
			total: 0,
			processed: 0,
			passed: 0,
			dropped: 0,
		});
		logger.info({ campaignId, total }, "no eligible leads for post fit check");
		return;
	}

	// Stable denominator for live progress before the first batch reports.
	// Taken here (pre-prune) so pruning during the step never shrinks it.
	await setStepTotal(campaignId, "post_fit_check", total);

	// Chunk the row range covered by eligible leads; the handler filters
	// eligible leads per range.
	const [maxRow] = await db
		.select({ value: max(leadsTable.rowNum) })
		.from(leadsTable)
		.where(
			and(
				eq(leadsTable.campaignId, campaignId),
				eq(leadsTable.titleFit, true),
				isNull(leadsTable.deletedAt),
			),
		);
	const maxRowNum = maxRow?.value ?? 0;
	if (maxRowNum <= 0) {
		logger.error(
			{ campaignId, total, maxRowNum },
			"eligible leads but no max rowNum; post fit check not fanned out",
		);
		return;
	}

	const batchSize = env.leadBatchSize;
	const chunks: Array<{ fromRow: number; toRow: number }> = [];
	for (let fromRow = 1; fromRow <= maxRowNum; fromRow += batchSize) {
		chunks.push({
			fromRow,
			toRow: Math.min(fromRow + batchSize - 1, maxRowNum),
		});
	}

	await Promise.all(
		chunks.map((chunk) =>
			publishPostFitCheck({
				campaignId,
				fromRow: chunk.fromRow,
				toRow: chunk.toRow,
			}),
		),
	);

	logger.info(
		{ campaignId, total, maxRowNum, batchSize, chunks: chunks.length },
		"post fit check fan-out published",
	);
}
