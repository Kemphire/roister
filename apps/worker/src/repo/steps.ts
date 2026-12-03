import {
	type CampaignStepInput,
	type CampaignStepKey,
	campaignSteps,
	campaignStepsEnum,
} from "@roister/server/src/db/schema/campaign.js";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../db/index.js";

export const validStepKeys: readonly CampaignStepKey[] =
	campaignStepsEnum.enumValues;

export type StepCounts = {
	total?: number;
	processed?: number;
	passed?: number;
	dropped?: number;
};

function stepWhere(campaignId: string, stepKey: CampaignStepKey) {
	return and(
		eq(campaignSteps.campaignId, campaignId),
		eq(campaignSteps.stepKey, stepKey),
	);
}

export async function ensureStep(
	campaignId: string,
	stepKey: CampaignStepKey,
): Promise<void> {
	await db
		.insert(campaignSteps)
		.values({ campaignId, stepKey })
		.onConflictDoNothing();
}

export async function markStepProcessing(
	campaignId: string,
	stepKey: CampaignStepKey,
): Promise<void> {
	await db
		.update(campaignSteps)
		.set({
			status: "processing",
			attempt: sql`${campaignSteps.attempt} + 1`,
			startedAt: new Date(),
			updatedAt: new Date(),
		})
		.where(stepWhere(campaignId, stepKey));
}

export async function markStepCompleted(
	campaignId: string,
	stepKey: CampaignStepKey,
	counts: StepCounts = {},
): Promise<void> {
	const patch: Partial<CampaignStepInput> = {
		status: "completed",
		completedAt: new Date(),
		lastError: null,
		updatedAt: new Date(),
	};

	for (const key of ["total", "processed", "passed", "dropped"] as const) {
		const value = counts[key];
		if (value !== undefined) patch[key] = value;
	}

	await db
		.update(campaignSteps)
		.set(patch)
		.where(stepWhere(campaignId, stepKey));
}

export async function markStepFailed(
	campaignId: string,
	stepKey: CampaignStepKey,
	message: string,
): Promise<void> {
	await db
		.update(campaignSteps)
		.set({
			status: "failed",
			lastError: message,
			updatedAt: new Date(),
		})
		.where(stepWhere(campaignId, stepKey));
}
