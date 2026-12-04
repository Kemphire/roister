import { Card } from "@/components/ui/card";
import type { CampaignStats } from "@/features/campaign/lib/campaigns";
import { cn } from "@/lib/utils";

const STAT_LABELS = [
	{ label: "Leads Imported", key: "totalImported" },
	{ label: "After Cleaning", key: "leftAfterPruning" },
	{ label: "Companies Scored", key: "companyFitTrue" },
	{ label: "Titles Scored", key: "titleFitTrue" },
] as const;

export function StatsRow({ stats }: { stats: CampaignStats }) {
	return (
		<Card className="grid grid-cols-2 gap-y-6 p-5 sm:grid-cols-4 sm:divide-x sm:divide-neutral-100">
			{STAT_LABELS.map(({ label, key }, index) => (
				<div
					key={key}
					className={cn(
						"min-w-0 px-4",
						index === 0 && "sm:pl-0",
						index === STAT_LABELS.length - 1 && "sm:pr-0",
					)}
				>
					<p className="truncate text-sm text-neutral-500">{label}</p>
					<p className="mt-1.5 text-2xl font-semibold tracking-tight text-neutral-900 tabular-nums">
						{stats[key].toLocaleString("en-IN")}
					</p>
				</div>
			))}
		</Card>
	);
}
