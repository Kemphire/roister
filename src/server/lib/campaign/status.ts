import { db } from "@db";
import {
	type CampaignStatus,
	campaignSteps,
	campaignStepsEnum,
	campaignsTable,
} from "@db/schema/campaign";
import { and, count, eq, inArray, isNull, notInArray, sql } from "drizzle-orm";

export const expectedStepCount = campaignStepsEnum.enumValues.length;

export type CampaignStatusSyncResult = {
	updated: number;
	campaignIds: string[];
};

export type CampaignStepCounts = {
	totalSteps: number;
	completedSteps: number;
	failedSteps: number;
};

export function isCampaignCompleted(counts: {
	totalSteps: number;
	completedSteps: number;
}): boolean {
	return (
		counts.totalSteps === expectedStepCount &&
		counts.completedSteps === expectedStepCount
	);
}

export function isCampaignFailed(counts: { failedSteps: number }): boolean {
	return counts.failedSteps > 0;
}

type StepCountRow = CampaignStepCounts & { id: string };

async function getCampaignStepCounts(
	excludedStatuses: CampaignStatus[],
): Promise<StepCountRow[]> {
	const rows = await db
		.select({
			id: campaignsTable.id,
			totalSteps: count(campaignSteps.id),
			completedSteps: sql<number>`count(*) filter (where ${campaignSteps.status} = 'completed')`,
			failedSteps: sql<number>`count(*) filter (where ${campaignSteps.status} = 'failed')`,
		})
		.from(campaignsTable)
		.innerJoin(campaignSteps, eq(campaignSteps.campaignId, campaignsTable.id))
		.where(
			and(
				isNull(campaignsTable.deletedAt),
				notInArray(campaignsTable.status, excludedStatuses),
			),
		)
		.groupBy(campaignsTable.id);

	return rows.map((row) => ({
		id: row.id,
		totalSteps: Number(row.totalSteps),
		completedSteps: Number(row.completedSteps),
		failedSteps: Number(row.failedSteps),
	}));
}

async function markCampaigns(
	campaignIds: string[],
	status: Extract<CampaignStatus, "completed" | "failed">,
): Promise<CampaignStatusSyncResult> {
	if (campaignIds.length === 0) {
		return { updated: 0, campaignIds: [] };
	}

	const updated = await db
		.update(campaignsTable)
		.set({ status, updatedAt: new Date() })
		.where(inArray(campaignsTable.id, campaignIds))
		.returning({ id: campaignsTable.id });

	return {
		updated: updated.length,
		campaignIds: updated.map((row) => row.id),
	};
}

/** Marks every non-paused campaign whose steps are all completed. */
export async function syncCompletedCampaigns(): Promise<CampaignStatusSyncResult> {
	const rows = await getCampaignStepCounts(["paused", "completed"]);
	const ids = rows
		.filter((row) => isCampaignCompleted(row))
		.map((row) => row.id);

	return markCampaigns(ids, "completed");
}

/** Marks every non-paused campaign that has at least one failed step. */
export async function syncFailedCampaigns(): Promise<CampaignStatusSyncResult> {
	const rows = await getCampaignStepCounts(["paused", "completed", "failed"]);
	const ids = rows.filter((row) => isCampaignFailed(row)).map((row) => row.id);

	return markCampaigns(ids, "failed");
}
