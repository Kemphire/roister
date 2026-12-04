import { db } from "@db";
import {
	type CampaignStepInput,
	type CampaignStepKey,
	type CampaignStepMetadata,
	campaignSteps,
	campaignStepsEnum,
} from "@db/schema/campaign";
import { and, eq, type SQL, sql } from "drizzle-orm";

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
	metadata?: Partial<CampaignStepMetadata>,
): Promise<void> {
	const patch: Partial<CampaignStepInput> & {
		metadata?: CampaignStepMetadata | SQL;
	} = {
		status: "completed",
		completedAt: new Date(),
		lastError: null,
		updatedAt: new Date(),
	};

	for (const key of ["total", "processed", "passed", "dropped"] as const) {
		const value = counts[key];
		if (value !== undefined) patch[key] = value;
	}

	if (metadata && Object.keys(metadata).length > 0) {
		// Merge into the existing metadata so concurrent/other steps don't clobber it.
		patch.metadata = sql`coalesce(${campaignSteps.metadata}, '{}'::jsonb) || ${JSON.stringify(metadata)}::jsonb`;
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
