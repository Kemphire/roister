import type { CampaignStatus } from "@db/schema/campaign";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const PROGRESS_LABELS: Record<CampaignStatus, string> = {
	processing: "Processing leads…",
	pending: "Waiting to start…",
	completed: "Processing complete",
	failed: "Processing failed",
	paused: "Paused",
};

const BAR_COLORS: Record<CampaignStatus, string> = {
	processing: "bg-primary",
	pending: "bg-transparent",
	completed: "bg-emerald-500",
	failed: "bg-red-500",
	paused: "bg-neutral-400",
};

type ProcessingProgressProps = {
	status: CampaignStatus;
	progress: number;
};

export function ProcessingProgress({
	status,
	progress,
}: ProcessingProgressProps) {
	return (
		<Card className="p-5">
			<div className="flex items-baseline justify-between gap-4">
				<p className="text-sm font-medium text-neutral-900">
					{PROGRESS_LABELS[status]}
				</p>
				<p className="font-mono text-sm font-semibold tabular-nums text-neutral-900">
					{progress.toLocaleString("en-IN")}%
				</p>
			</div>
			<div className="mt-3 h-2.5 overflow-hidden rounded-full bg-neutral-200/80">
				<div
					style={{ width: `${Math.min(Math.max(progress, 0), 100)}%` }}
					className={cn(
						"h-full rounded-full transition-[width] duration-500 ease-out",
						BAR_COLORS[status],
					)}
				/>
			</div>
		</Card>
	);
}
