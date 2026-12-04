"use client";

import { type RefCallback, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { CampaignLead } from "@/features/campaign/lib/campaigns";
import { cn } from "@/lib/utils";

function FitCell({ value }: { value: boolean | null }) {
	if (value === null) {
		return <span className="text-neutral-300">&mdash;</span>;
	}
	return value ? (
		<Badge tone="success" dot={false}>
			Fit
		</Badge>
	) : (
		<Badge tone="danger" dot={false}>
			No Fit
		</Badge>
	);
}

function Checkbox({
	checked,
	indeterminate = false,
	onChange,
	label,
}: {
	checked: boolean;
	indeterminate?: boolean;
	onChange: () => void;
	label: string;
}) {
	return (
		<input
			type="checkbox"
			aria-label={label}
			checked={checked}
			// Ref runs before paint; the checked prop alone can't set the
			// mixed state, so wire the DOM property directly.
			ref={
				((node: HTMLInputElement | null) => {
					if (node) node.indeterminate = indeterminate;
				}) as RefCallback<HTMLInputElement>
			}
			onChange={onChange}
			className="size-4 cursor-pointer rounded border-neutral-300 accent-primary"
		/>
	);
}

export function LeadsTable({ leads }: { leads: CampaignLead[] }) {
	const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

	const selectedCount = leads.filter((lead) => selected.has(lead.id)).length;
	const allSelected = leads.length > 0 && selectedCount === leads.length;
	const someSelected = selectedCount > 0 && !allSelected;

	const toggleAll = () => {
		setSelected(
			allSelected ? new Set() : new Set(leads.map((lead) => lead.id)),
		);
	};

	const toggleOne = (id: string) => {
		setSelected((prev) => {
			const next = new Set(prev);
			if (next.has(id)) {
				next.delete(id);
			} else {
				next.add(id);
			}
			return next;
		});
	};

	return (
		<Card className="overflow-hidden p-0">
			<div className="overflow-x-auto">
				<table className="w-full text-left text-sm">
					<thead>
						<tr className="border-b border-neutral-100 text-xs font-medium tracking-wide text-neutral-500 uppercase">
							<th scope="col" className="w-12 px-4 py-3">
								<Checkbox
									checked={allSelected}
									indeterminate={someSelected}
									onChange={toggleAll}
									label="Select all leads on this page"
								/>
							</th>
							<th scope="col" className="px-4 py-3">
								Email
							</th>
							<th scope="col" className="px-4 py-3">
								First Name
							</th>
							<th scope="col" className="px-4 py-3">
								Company
							</th>
							<th scope="col" className="px-4 py-3">
								Company Fit
							</th>
							<th scope="col" className="px-4 py-3">
								Title Fit
							</th>
						</tr>
					</thead>
					<tbody>
						{leads.map((lead) => (
							<tr
								key={lead.id}
								className={cn(
									"border-b border-neutral-100 transition-colors last:border-b-0",
									selected.has(lead.id)
										? "bg-primary/[0.04]"
										: "hover:bg-neutral-50/60",
								)}
							>
								<td className="px-4 py-3.5">
									<Checkbox
										checked={selected.has(lead.id)}
										onChange={() => toggleOne(lead.id)}
										label={`Select ${lead.email}`}
									/>
								</td>
								<td className="px-4 py-3.5 font-medium text-neutral-900">
									{lead.email}
								</td>
								<td className="px-4 py-3.5 text-neutral-700">
									{lead.firstName}
								</td>
								<td className="px-4 py-3.5 text-neutral-700">
									{lead.organization ?? (
										<span className="text-neutral-300">&mdash;</span>
									)}
								</td>
								<td className="px-4 py-3.5">
									<FitCell value={lead.companyFit} />
								</td>
								<td className="px-4 py-3.5">
									<FitCell value={lead.titleFit} />
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</Card>
	);
}
