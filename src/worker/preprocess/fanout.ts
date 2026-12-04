import { publishPreprocessing } from "@server/lib/queue";
import { env } from "../config";
import { logger } from "../logger";
import { ensureStep, setStepTotal } from "../repo/steps";
import { completePreprocessingStep } from "./step-state";

/**
 * Publishes one preprocessing message per LEAD_BATCH_SIZE chunk of lead rowNums.
 * Pure fan-out: creates no rows. The consumer (preprocessing handler) creates
 * its own stepBatches row. Message idempotency keys make redelivered import
 * jobs safe to re-publish.
 */
export async function fanoutPreprocessing(
	campaignId: string,
	totalLeads: number,
): Promise<void> {
	const batchSize = env.leadBatchSize;

	if (totalLeads <= 0) {
		// Without this a zero-lead campaign would leave the step pending forever.
		logger.info({ campaignId, totalLeads }, "no leads to preprocess");
		await completePreprocessingStep(campaignId, {
			total: 0,
			processed: 0,
			passed: 0,
			dropped: 0,
		});
		return;
	}

	const chunks: Array<{ fromRow: number; toRow: number }> = [];
	for (let fromRow = 1; fromRow <= totalLeads; fromRow += batchSize) {
		chunks.push({
			fromRow,
			toRow: Math.min(fromRow + batchSize - 1, totalLeads),
		});
	}

	// The step row must exist before the total lands on it; a fast batch could
	// otherwise report progress against a missing row or a zero denominator.
	await ensureStep(campaignId, "preprocessing");
	await setStepTotal(campaignId, "preprocessing", totalLeads);

	await Promise.all(
		chunks.map((chunk) =>
			publishPreprocessing({
				campaignId,
				fromRow: chunk.fromRow,
				toRow: chunk.toRow,
			}),
		),
	);

	logger.info(
		{ campaignId, totalLeads, batchSize, chunks: chunks.length },
		"preprocessing fan-out published",
	);
}
