import { type DBExecutor, db } from "@db";
import { campaignSteps, campaignsTable } from "@db/schema/campaign";
import { and, eq, inArray, sql } from "drizzle-orm";

/**
 * Moves a campaign out of "pending" when its first pipeline step starts.
 * Guarded on the current status so paused/completed/failed campaigns keep
 * their status when a message is redelivered.
 */
export async function markCampaignProcessing(
	campaignId: string,
): Promise<void> {
	await db
		.update(campaignsTable)
		.set({ status: "processing", updatedAt: new Date() })
		.where(
			and(
				eq(campaignsTable.id, campaignId),
				eq(campaignsTable.status, "pending"),
			),
		);
}

/**
 * Marks a campaign completed once every one of its steps is completed.
 * Allows a previously failed campaign to recover to completed, but never
 * overrides a paused campaign.
 */
export async function markCampaignCompletedIfAllStepsCompleted(
	ex: DBExecutor,
	campaignId: string,
): Promise<void> {
	await ex
		.update(campaignsTable)
		.set({ status: "completed", updatedAt: new Date() })
		.where(
			and(
				eq(campaignsTable.id, campaignId),
				inArray(campaignsTable.status, ["pending", "processing", "failed"]),
				sql`not exists (
					select 1
					from ${campaignSteps}
					where ${campaignSteps.campaignId} = ${campaignsTable.id}
						and ${campaignSteps.status} <> 'completed'
				)`,
			),
		);
}

/**
 * Marks a campaign failed as soon as any one of its steps fails, unless the
 * campaign is already completed, failed, or paused.
 */
export async function markCampaignFailedIfAnyStepFailed(
	ex: DBExecutor,
	campaignId: string,
): Promise<void> {
	await ex
		.update(campaignsTable)
		.set({ status: "failed", updatedAt: new Date() })
		.where(
			and(
				eq(campaignsTable.id, campaignId),
				inArray(campaignsTable.status, ["pending", "processing"]),
				sql`exists (
					select 1
					from ${campaignSteps}
					where ${campaignSteps.campaignId} = ${campaignsTable.id}
						and ${campaignSteps.status} = 'failed'
				)`,
			),
		);
}
