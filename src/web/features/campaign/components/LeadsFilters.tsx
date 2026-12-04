"use client";

import { CaretDownIcon } from "@phosphor-icons/react";
import type {
	LeadFitFilter,
	LeadStatusFilter,
} from "@/features/campaign/lib/campaigns";
import { cn } from "@/lib/utils";

const COMPANY_FIT_OPTIONS: { value: LeadFitFilter; label: string }[] = [
	{ value: "all", label: "All" },
	{ value: "fit", label: "Fit" },
	{ value: "no_fit", label: "No Fit" },
	{ value: "unevaluated", label: "Not Evaluated" },
];

const TITLE_FIT_OPTIONS = COMPANY_FIT_OPTIONS;

const STATUS_OPTIONS: { value: LeadStatusFilter; label: string }[] = [
	{ value: "pending", label: "Pending" },
	{ value: "pruned", label: "Pruned" },
	{ value: "all", label: "All" },
];

export type LeadsFilterState = {
	companyFit: LeadFitFilter;
	titleFit: LeadFitFilter;
	status: LeadStatusFilter;
};

function FilterSelect<T extends string>({
	label,
	value,
	options,
	onChange,
}: {
	label: string;
	value: T;
	options: { value: T; label: string }[];
	onChange: (value: T) => void;
}) {
	return (
		<label className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-sm shadow-sm transition-colors hover:border-neutral-300">
			<span className="text-neutral-500">{label}:</span>
			<span className="relative inline-flex items-center">
				<select
					aria-label={label}
					value={value}
					onChange={(event) => onChange(event.target.value as T)}
					className="cursor-pointer appearance-none bg-transparent pr-5 font-medium text-neutral-900 focus:outline-none"
				>
					{options.map((option) => (
						<option key={option.value} value={option.value}>
							{option.label}
						</option>
					))}
				</select>
				<CaretDownIcon
					size={12}
					className="pointer-events-none absolute right-0 text-neutral-500"
				/>
			</span>
		</label>
	);
}

export function LeadsFilters({
	filters,
	onChange,
	className,
}: {
	filters: LeadsFilterState;
	/** Receives the changed slice only; the caller merges state. */
	onChange: (patch: Partial<LeadsFilterState>) => void;
	className?: string;
}) {
	return (
		<div className={cn("flex flex-wrap items-center gap-3", className)}>
			<FilterSelect
				label="Company Fit"
				value={filters.companyFit}
				options={COMPANY_FIT_OPTIONS}
				onChange={(companyFit) => onChange({ companyFit })}
			/>
			<FilterSelect
				label="Title Fit"
				value={filters.titleFit}
				options={TITLE_FIT_OPTIONS}
				onChange={(titleFit) => onChange({ titleFit })}
			/>
			<FilterSelect
				label="Status"
				value={filters.status}
				options={STATUS_OPTIONS}
				onChange={(status) => onChange({ status })}
			/>
		</div>
	);
}
