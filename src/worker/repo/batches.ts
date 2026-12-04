import { db } from "@db";
import {
	type CampaignStepKey,
	campaignSteps,
	type StepBatch,
	stepBatches,
} from "@db/schema/campaign";
import { leadStepResults, leadsTable } from "@db/schema/leads";
import { and, count, eq, inArray, isNull, sql } from "drizzle-orm";
import { ensureStep } from "./steps";

const unfinishedBatchStatuses = ["pending", "processing", "failed"] as const;

export async function findOrCreateBatch(input: {
	campaignId: string;
	stepKey: CampaignStepKey;
	fromRow: number;
	toRow: number;
	batchNo: number;
}): Promise<StepBatch> {
	const { campaignId, stepKey, fromRow, toRow, batchNo } = input;

	const stepWhere = and(
		eq(campaignSteps.campaignId, campaignId),
		eq(campaignSteps.stepKey, stepKey),
	);

	let [step]: Array<{ id: string }> = await db
		.select({ id: campaignSteps.id })
		.from(campaignSteps)
		.where(stepWhere)
		.limit(1);

	if (!step) {
		await ensureStep(campaignId, stepKey);
		[step] = await db
			.select({ id: campaignSteps.id })
			.from(campaignSteps)
			.where(stepWhere)
			.limit(1);
	}
	if (!step) {
		throw new Error(
			`campaign step not found after ensure: campaignId=${campaignId} stepKey=${stepKey}`,
		);
	}

	const batchWhere = and(
		eq(stepBatches.campaignStepId, step.id),
		eq(stepBatches.batchNo, batchNo),
	);

	const [existing] = await db
		.select()
		.from(stepBatches)
		.where(batchWhere)
		.limit(1);
	if (existing) return existing;

	await db
		.insert(stepBatches)
		.values({ campaignStepId: step.id, batchNo, fromRow, toRow })
		.onConflictDoNothing();

	const [batch] = await db
		.select()
		.from(stepBatches)
		.where(batchWhere)
		.limit(1);
	if (!batch) {
		// Re-query once more; a concurrent worker may have inserted it in a race window.
		const [retry] = await db
			.select()
			.from(stepBatches)
			.where(batchWhere)
			.limit(1);
		if (retry) return retry;

		throw new Error(
			`step batch not found after insert: campaignStepId=${step.id} batchNo=${batchNo}`,
		);
	}
	return batch;
}

export async function markBatchProcessing(batchId: string): Promise<void> {
	await db
		.update(stepBatches)
		.set({
			status: "processing",
			attempt: sql`${stepBatches.attempt} + 1`,
			startedAt: new Date(),
			updatedAt: new Date(),
		})
		.where(eq(stepBatches.id, batchId));
}

export async function markBatchCompleted(batchId: string): Promise<void> {
	await db
		.update(stepBatches)
		.set({
			status: "completed",
			completedAt: new Date(),
			lastError: null,
			updatedAt: new Date(),
		})
		.where(eq(stepBatches.id, batchId));
}

export async function markBatchFailed(
	batchId: string,
	message: string,
): Promise<void> {
	await db
		.update(stepBatches)
		.set({
			status: "failed",
			lastError: message,
			updatedAt: new Date(),
		})
		.where(eq(stepBatches.id, batchId));
}

export async function countUnfinishedBatches(
	campaignStepId: string,
): Promise<number> {
	const [row] = await db
		.select({ value: count() })
		.from(stepBatches)
		.where(
			and(
				eq(stepBatches.campaignStepId, campaignStepId),
				inArray(stepBatches.status, [...unfinishedBatchStatuses]),
			),
		);
	return Number(row?.value ?? 0);
}

export async function hasFailedBatches(
	campaignStepId: string,
): Promise<boolean> {
	const [row] = await db
		.select({ id: stepBatches.id })
		.from(stepBatches)
		.where(
			and(
				eq(stepBatches.campaignStepId, campaignStepId),
				eq(stepBatches.status, "failed"),
			),
		)
		.limit(1);
	return row !== undefined;
}

export type PreprocessingAggregate = {
	total: number;
	processed: number;
	passed: number;
	dropped: number;
	droppedReasons: Record<string, number>;
};

export async function aggregatePreprocessingResults(
	campaignId: string,
): Promise<PreprocessingAggregate> {
	const [leadsCount] = await db
		.select({ value: count() })
		.from(leadsTable)
		.where(
			and(eq(leadsTable.campaignId, campaignId), isNull(leadsTable.deletedAt)),
		);
	const total = Number(leadsCount?.value ?? 0);

	const rows = await db
		.select({
			status: leadStepResults.status,
			verdict: leadStepResults.verdict,
			value: count(),
		})
		.from(leadStepResults)
		.where(
			and(
				eq(leadStepResults.campaignId, campaignId),
				eq(leadStepResults.stepKey, "preprocessing"),
			),
		)
		.groupBy(leadStepResults.status, leadStepResults.verdict);

	let processed = 0;
	let dropped = 0;
	const droppedReasons: Record<string, number> = {};
	for (const row of rows) {
		const value = Number(row.value);
		processed += value;
		if (row.status === "dropped") {
			dropped += value;
			droppedReasons[row.verdict] = (droppedReasons[row.verdict] ?? 0) + value;
		}
	}

	return {
		total,
		processed,
		passed: Math.max(0, total - dropped),
		dropped,
		droppedReasons,
	};
}
