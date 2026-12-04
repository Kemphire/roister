import { db } from "@db";
import {
	type CampaignStepMetadata,
	campaignSteps,
	type FitBatchMetadata,
	stepBatches,
} from "@db/schema/campaign";
import { leadStepResults, leadsTable } from "@db/schema/leads";
import { and, count, eq, isNull } from "drizzle-orm";

/**
 * Leads a fit step must evaluate: for company_fit every non-pruned lead, for
 * title_fit only leads that passed company_fit.
 */
export async function countFitEligibleLeads(
	campaignId: string,
	stepKey: "company_fit" | "title_fit",
): Promise<number> {
	const where =
		stepKey === "company_fit"
			? and(
					eq(leadsTable.campaignId, campaignId),
					eq(leadsTable.status, "pending"),
					isNull(leadsTable.deletedAt),
				)
			: and(
					eq(leadsTable.campaignId, campaignId),
					eq(leadsTable.companyFit, true),
					isNull(leadsTable.deletedAt),
				);

	const [row] = await db
		.select({ value: count() })
		.from(leadsTable)
		.where(where);
	return Number(row?.value ?? 0);
}

export type FitStepAggregate = {
	total: number;
	processed: number;
	/** verdict "fit" */
	passed: number;
	/** verdict "no_fit" */
	dropped: number;
	/** summed per-batch LLM usage, recorded on the campaign step */
	metadata: CampaignStepMetadata;
};

export async function aggregateFitStep(
	campaignId: string,
	stepKey: "company_fit" | "title_fit",
): Promise<FitStepAggregate> {
	const total = await countFitEligibleLeads(campaignId, stepKey);

	const verdictRows = await db
		.select({ verdict: leadStepResults.verdict, value: count() })
		.from(leadStepResults)
		.where(
			and(
				eq(leadStepResults.campaignId, campaignId),
				eq(leadStepResults.stepKey, stepKey),
			),
		)
		.groupBy(leadStepResults.verdict);

	let processed = 0;
	let passed = 0;
	let dropped = 0;
	for (const row of verdictRows) {
		const value = Number(row.value);
		processed += value;
		if (row.verdict === "fit") passed += value;
		else if (row.verdict === "no_fit") dropped += value;
	}

	// Sum the per-batch LLM accounting recorded in step_batches.metadata.
	const batchRows = await db
		.select({ metadata: stepBatches.metadata })
		.from(stepBatches)
		.innerJoin(campaignSteps, eq(stepBatches.campaignStepId, campaignSteps.id))
		.where(
			and(
				eq(campaignSteps.campaignId, campaignId),
				eq(campaignSteps.stepKey, stepKey),
			),
		);

	const metadata: CampaignStepMetadata = {};
	let inputTokens = 0;
	let outputTokens = 0;
	let costUsd = 0;
	let durationMs = 0;
	for (const { metadata: batchMetadata } of batchRows) {
		const batch: FitBatchMetadata | undefined = batchMetadata ?? undefined;
		if (batch?.model) metadata.model = batch.model;
		inputTokens += batch?.usage?.inputTokens ?? 0;
		outputTokens += batch?.usage?.outputTokens ?? 0;
		costUsd += batch?.costUsd ?? 0;
		durationMs += batch?.durationMs ?? 0;
	}
	if (batchRows.length > 0) {
		metadata.usage = {
			inputTokens,
			outputTokens,
			totalTokens: inputTokens + outputTokens,
		};
		metadata.costUsd = costUsd;
		metadata.durationMs = durationMs;
	}

	return { total, processed, passed, dropped, metadata };
}
