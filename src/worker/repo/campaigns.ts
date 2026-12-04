import { db } from "@db";
import { campaignsTable } from "@db/schema/campaign";
import { and, eq } from "drizzle-orm";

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
