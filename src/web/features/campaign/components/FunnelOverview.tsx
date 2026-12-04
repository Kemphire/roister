import { Card } from "@/components/ui/card";
import type { CampaignOverviewCounts } from "@/features/campaign/lib/campaigns";
import { cn } from "@/lib/utils";

type StatCard = {
	label: string;
	value: number;
	/** Green highlight for the final funnel outcome. */
	tone?: "success";
};

type BreakdownRow = {
	label: string;
	value: number;
};

export function FunnelOverview({
	overview,
}: {
	overview: CampaignOverviewCounts;
}) {
	const funnelCards: StatCard[] = [
		{ label: "Total Imported", value: overview.totalImported },
		{ label: "After Cleaning", value: overview.afterCleaning },
		{ label: "Company Fit", value: overview.companyFitted },
		{ label: "Title Fit", value: overview.titleFitted },
		{ label: "Dropped – Personal Email", value: overview.droppedPersonalEmail },
		{
			label: "Dropped – Domain Mismatch",
			value: overview.droppedDomainMismatch,
		},
		{
			label: "Final Qualified Leads",
			value: overview.finalQualifiedLeads,
			tone: "success",
		},
	];

	// Fit rejections are funnel losses: candidates entering each fit step
	// minus the ones that passed it.
	const breakdownRows: BreakdownRow[] = [
		{ label: "Blank emails (dropped)", value: overview.droppedBlankEmails },
		{
			label: "Malformed emails (dropped)",
			value: overview.droppedMalformedEmails,
		},
		{ label: "Duplicate emails (dropped)", value: overview.droppedDuplicates },
		{
			label: "Company no fit",
			value: Math.max(overview.afterCleaning - overview.companyFitted, 0),
		},
		{
			label: "Title no fit",
			value: Math.max(overview.companyFitted - overview.titleFitted, 0),
		},
	];

	return (
		<div className="space-y-4">
			<div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
				{funnelCards.slice(0, 4).map((card) => (
					<StatCardView key={card.label} card={card} />
				))}
			</div>
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
				{funnelCards.slice(4).map((card) => (
					<StatCardView key={card.label} card={card} />
				))}
			</div>

			<Card className="p-6">
				<h2 className="text-lg font-semibold tracking-tight text-neutral-900">
					Processing Breakdown
				</h2>
				<dl className="mt-3 divide-y divide-neutral-100">
					{breakdownRows.map((row) => (
						<div
							key={row.label}
							className="flex items-center justify-between gap-4 py-3"
						>
							<dt className="text-sm text-neutral-700">{row.label}</dt>
							<dd className="text-sm font-semibold tabular-nums text-neutral-900">
								{row.value.toLocaleString("en-IN")}
							</dd>
						</div>
					))}
				</dl>
			</Card>
		</div>
	);
}

function StatCardView({ card }: { card: StatCard }) {
	return (
		<Card
			className={cn(
				"p-4",
				card.tone === "success" &&
					"border-emerald-200 bg-emerald-50 ring-emerald-950/[0.03]",
			)}
		>
			<p
				className={cn(
					"text-sm",
					card.tone === "success" ? "text-emerald-700" : "text-neutral-700",
				)}
			>
				{card.label}
			</p>
			<p
				className={cn(
					"mt-1.5 text-2xl font-semibold tracking-tight tabular-nums",
					card.tone === "success" ? "text-emerald-900" : "text-neutral-900",
				)}
			>
				{card.value.toLocaleString("en-IN")}
			</p>
		</Card>
	);
}
