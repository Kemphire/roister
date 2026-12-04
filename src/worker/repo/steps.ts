import { db } from "@db";
import {
	type CampaignStepInput,
	type CampaignStepKey,
	type CampaignStepMetadata,
	campaignSteps,
	campaignStepsEnum,
} from "@db/schema/campaign";
import { leadStepResults, leadsTable } from "@db/schema/leads";
import { and, eq, type SQL, sql } from "drizzle-orm";
import {
	markCampaignCompletedIfAllStepsCompleted,
	markCampaignFailedIfAnyStepFailed,
} from "./campaigns";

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

	await db.transaction(async (tx) => {
		await tx
			.update(campaignSteps)
			.set(patch)
			.where(stepWhere(campaignId, stepKey));
		await markCampaignCompletedIfAllStepsCompleted(tx, campaignId);
	});
}

export async function markStepFailed(
	campaignId: string,
	stepKey: CampaignStepKey,
	message: string,
): Promise<void> {
	await db.transaction(async (tx) => {
		await tx
			.update(campaignSteps)
			.set({
				status: "failed",
				lastError: message,
				updatedAt: new Date(),
			})
			.where(stepWhere(campaignId, stepKey));
		await markCampaignFailedIfAnyStepFailed(tx, campaignId);
	});
}

/**
 * Set the step's total once at fan-out time, so live progress has a stable
 * denominator before the first batch reports. Guarded to only fill a still-zero
 * total, making redelivered fan-outs idempotent.
 */
export async function setStepTotal(
	campaignId: string,
	stepKey: CampaignStepKey,
	total: number,
): Promise<void> {
	if (total <= 0) return;
	await db
		.update(campaignSteps)
		.set({ total, updatedAt: new Date() })
		.where(and(stepWhere(campaignId, stepKey), eq(campaignSteps.total, 0)));
}

/**
 * Live-sync the step's `processed` counter from lead_step_results after each
 * batch completes, so the progress bar reflects in-flight work instead of only
 * the completion-time snapshot written by markStepCompleted.
 *
 * Resync (not increment): the counter is re-derived from the per-lead result
 * rows, so redelivered batches or a crash between markBatchCompleted and this
 * sync can never double-count.
 */
export async function syncStepCounters(
	campaignId: string,
	stepKey: CampaignStepKey,
): Promise<void> {
	// title_fit has no single fan-out moment (its jobs are published per
	// company_fit batch), so its denominator is resynced live: the eligible set
	// is every lead with companyFit = true, which only grows until company_fit
	// completes. The other steps get a stable total via setStepTotal at fan-out.
	const totalPatch: { total?: SQL } =
		stepKey === "title_fit"
			? {
					total: sql`(select count(*) from ${leadsTable} where ${leadsTable.campaignId} = ${campaignId} and ${leadsTable.companyFit} is true and ${leadsTable.deletedAt} is null)`,
				}
			: {};

	await db
		.update(campaignSteps)
		.set({
			processed: sql`(select count(*) from ${leadStepResults} where ${leadStepResults.campaignId} = ${campaignId} and ${leadStepResults.stepKey} = ${stepKey} and ${leadStepResults.processedAt} is not null)`,
			updatedAt: new Date(),
			...totalPatch,
		})
		.where(stepWhere(campaignId, stepKey));
}
