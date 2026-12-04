import { db } from "@db";
import { campaignSteps } from "@db/schema/campaign";
import { leadsTable } from "@db/schema/leads";
import { publishCompanyFit } from "@server/lib/queue";
import { and, eq, inArray, isNull, max } from "drizzle-orm";
import { env } from "../config";
import { logger } from "../logger";
import { triggerPostFitCheck } from "../post-fit/fanout";
import { countFitEligibleLeads } from "../repo/fit";
import { ensureStep, markStepCompleted, setStepTotal } from "../repo/steps";

/**
 * Runs company_fit once both of its dependencies are done. Called at the end
 * of preprocessing and prompt_gen (and on their redelivery paths), so it must
 * be safe to run any number of times: it fans out only when both dependency
 * steps are "completed" and the company_fit step is still "pending".
 *
 * Concurrent calls may both pass the pending check; duplicate fan-out messages
 * are deduped by the queue's idempotency keys.
 */
export async function triggerCompanyFit(campaignId: string): Promise<void> {
	const steps = await db
		.select({ stepKey: campaignSteps.stepKey, status: campaignSteps.status })
		.from(campaignSteps)
		.where(
			and(
				eq(campaignSteps.campaignId, campaignId),
				inArray(campaignSteps.stepKey, [
					"preprocessing",
					"prompt_gen",
					"company_fit",
				]),
			),
		);

	const statusByStep = new Map(
		steps.map((step) => [step.stepKey, step.status] as const),
	);
	if (
		statusByStep.get("preprocessing") !== "completed" ||
		statusByStep.get("prompt_gen") !== "completed"
	) {
		return;
	}

	await ensureStep(campaignId, "company_fit");
	if ((statusByStep.get("company_fit") ?? "pending") !== "pending") {
		return;
	}

	const total = await countFitEligibleLeads(campaignId, "company_fit");
	if (total === 0) {
		// Nothing to evaluate: complete both fit steps so neither hangs pending.
		await ensureStep(campaignId, "title_fit");
		await markStepCompleted(campaignId, "company_fit", {
			total: 0,
			processed: 0,
			passed: 0,
			dropped: 0,
		});
		await markStepCompleted(campaignId, "title_fit", {
			total: 0,
			processed: 0,
			passed: 0,
			dropped: 0,
		});
		logger.info({ campaignId, total }, "no eligible leads for company fit");
		// Both fit steps are now completed; run the email-rule prune (no-op
		// here, but it must complete post_fit_check so it doesn't hang pending).
		await triggerPostFitCheck(campaignId);
		return;
	}

	// Stable denominator for live progress before the first batch reports.
	await setStepTotal(campaignId, "company_fit", total);

	// Chunk the full rowNum range so every pruned lead's row is covered too;
	// the handler filters eligible leads per range.
	const [maxRow] = await db
		.select({ value: max(leadsTable.rowNum) })
		.from(leadsTable)
		.where(
			and(
				eq(leadsTable.campaignId, campaignId),
				eq(leadsTable.status, "pending"),
				isNull(leadsTable.deletedAt),
			),
		);
	const maxRowNum = maxRow?.value ?? 0;
	if (maxRowNum <= 0) {
		logger.error(
			{ campaignId, total, maxRowNum },
			"eligible leads but no max rowNum; company fit not fanned out",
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
			publishCompanyFit({
				campaignId,
				fromRow: chunk.fromRow,
				toRow: chunk.toRow,
			}),
		),
	);

	logger.info(
		{ campaignId, total, maxRowNum, batchSize, chunks: chunks.length },
		"company fit fan-out published",
	);
}
