import { db } from "@db";
import { leadStepResults, leadsTable } from "@db/schema/leads";
import { and, count, eq, isNull } from "drizzle-orm";

export type PostFitAggregate = {
	total: number;
	processed: number;
	passed: number;
	dropped: number;
	droppedReasons: Record<string, number>;
};

/** Leads the post_fit_check step must evaluate: both fits passed, still in the pipeline. */
export async function countPostFitEligibleLeads(
	campaignId: string,
): Promise<number> {
	const [row] = await db
		.select({ value: count() })
		.from(leadsTable)
		.where(
			and(
				eq(leadsTable.campaignId, campaignId),
				eq(leadsTable.titleFit, true),
				eq(leadsTable.status, "pending"),
				isNull(leadsTable.deletedAt),
			),
		);
	return Number(row?.value ?? 0);
}

/**
 * Total = every lead that passed both fit checks (`titleFit = true`), including
 * the ones this step pruned: pruning sets `status = "pruned"` but leaves the
 * fit columns untouched, so re-aggregation after completion stays stable.
 */
export async function aggregatePostFitResults(
	campaignId: string,
): Promise<PostFitAggregate> {
	const [leadsCount] = await db
		.select({ value: count() })
		.from(leadsTable)
		.where(
			and(
				eq(leadsTable.campaignId, campaignId),
				eq(leadsTable.titleFit, true),
				isNull(leadsTable.deletedAt),
			),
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
				eq(leadStepResults.stepKey, "post_fit_check"),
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
