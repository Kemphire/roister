import type { CampaignStep, CampaignStepKey } from "@db/schema/campaign";
import { CheckIcon, XIcon } from "@phosphor-icons/react";
import { Fragment } from "react";
import { cn } from "@/lib/utils";

type TrackerStage = {
	stepKey: CampaignStepKey;
	label: string;
};

// The five UI stages in pipeline order; icp_parse and prompt_gen are parallel
// prerequisites of company_fit and are not shown.
const TRACKER_STAGES: TrackerStage[] = [
	{ stepKey: "import", label: "Import" },
	{ stepKey: "preprocessing", label: "Clean" },
	{ stepKey: "company_fit", label: "Company Fit" },
	{ stepKey: "title_fit", label: "Title Fit" },
	{ stepKey: "post_fit_check", label: "Finalize" },
];

function nodeState(status: CampaignStep["status"] | undefined) {
	if (status === "completed") return "completed" as const;
	if (status === "processing") return "processing" as const;
	if (status === "failed") return "failed" as const;
	return "idle" as const;
}

export function StepTracker({ steps }: { steps: CampaignStep[] }) {
	const statusByKey = new Map(
		steps.map((step) => [step.stepKey, step.status] as const),
	);

	return (
		<div className="flex items-start">
			{TRACKER_STAGES.map((stage, index) => {
				const status = nodeState(statusByKey.get(stage.stepKey));
				const isLast = index === TRACKER_STAGES.length - 1;

				return (
					<Fragment key={stage.stepKey}>
						<div className="flex w-20 flex-col items-center gap-2">
							{status === "completed" ? (
								<span
									aria-hidden="true"
									className="flex size-8 items-center justify-center rounded-full bg-primary text-white"
								>
									<CheckIcon size={16} weight="bold" />
								</span>
							) : status === "failed" ? (
								<span
									aria-hidden="true"
									className="flex size-8 items-center justify-center rounded-full bg-red-500 text-white"
								>
									<XIcon size={16} weight="bold" />
								</span>
							) : (
								<span
									aria-hidden="true"
									className={cn(
										"size-8 rounded-full border-2 bg-white",
										status === "processing"
											? "border-primary"
											: "border-neutral-200",
									)}
								/>
							)}
							<span
								className={cn(
									"text-center text-xs font-medium",
									status === "idle" ? "text-neutral-400" : "text-neutral-900",
								)}
							>
								{stage.label}
							</span>
						</div>
						{!isLast ? (
							<span
								aria-hidden="true"
								className={cn(
									"mt-[15px] h-0.5 flex-1 rounded-full",
									status === "completed" ? "bg-primary" : "bg-neutral-200",
								)}
							/>
						) : null}
					</Fragment>
				);
			})}
		</div>
	);
}
