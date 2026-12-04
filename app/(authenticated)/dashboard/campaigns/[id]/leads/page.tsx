"use client";

import { DownloadSimpleIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { LeadsFilterState } from "@/features/campaign/components/LeadsFilters";
import { LeadsFilters } from "@/features/campaign/components/LeadsFilters";
import { LeadsTable } from "@/features/campaign/components/LeadsTable";
import { Pagination } from "@/features/campaign/components/Pagination";
import {
	type CampaignLead,
	exportCampaignLeads,
	getCampaignLeads,
} from "@/features/campaign/lib/campaigns";

const PAGE_SIZE = 7;
const SKELETON_ROWS = [0, 1, 2, 3, 4];

const DEFAULT_FILTERS: LeadsFilterState = {
	companyFit: "all",
	titleFit: "all",
	// Non-pruned leads only; "All" opts into pruned rows.
	status: "pending",
};

export default function CampaignLeadsPage() {
	const params = useParams<{ id: string }>();
	const id = params.id;
	const [filters, setFilters] = useState<LeadsFilterState>(DEFAULT_FILTERS);
	const [page, setPage] = useState(1);
	const [result, setResult] = useState<{
		leads: CampaignLead[];
		total: number;
	} | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(true);
	const [exporting, setExporting] = useState(false);
	const [exportError, setExportError] = useState<string | null>(null);

	const load = useCallback(async () => {
		try {
			setResult(
				await getCampaignLeads(id, {
					page,
					limit: PAGE_SIZE,
					...filters,
				}),
			);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Load leads failed");
		}
	}, [id, page, filters]);

	useEffect(() => {
		setLoading(true);
		setError(null);
		void load().finally(() => setLoading(false));
	}, [load]);

	const changeFilters = (patch: Partial<LeadsFilterState>) => {
		setFilters((prev) => ({ ...prev, ...patch }));
		// Filter changes always jump back to the first page.
		setPage(1);
	};

	const exportLeads = useCallback(async () => {
		setExporting(true);
		setExportError(null);
		try {
			await exportCampaignLeads(id, filters);
		} catch (err) {
			setExportError(
				err instanceof Error ? err.message : "Export leads failed",
			);
		}
	}, [id, filters]);

	if (loading && !result) {
		return (
			<div className="space-y-6">
				<div className="flex flex-wrap items-center gap-3">
					{[0, 1, 2].map((index) => (
						<div
							key={index}
							className="h-10 w-36 animate-pulse rounded-lg bg-neutral-100"
						/>
					))}
				</div>
				<Card className="p-6">
					<div className="space-y-5">
						{SKELETON_ROWS.map((row) => (
							<div
								key={row}
								className="h-4 animate-pulse rounded-full bg-neutral-100"
								style={{ width: `${92 - (row % 3) * 14}%` }}
							/>
						))}
					</div>
				</Card>
			</div>
		);
	}

	if (error && !result) {
		return (
			<Card className="overflow-hidden p-0">
				<div
					role="alert"
					className="flex flex-col items-center px-6 py-16 text-center"
				>
					<span className="flex size-12 items-center justify-center rounded-full bg-red-50 text-red-600">
						<WarningCircleIcon size={22} />
					</span>
					<p className="mt-4 text-sm font-semibold text-neutral-900">
						Couldn&apos;t load leads
					</p>
					<p className="mt-1 max-w-sm text-sm leading-relaxed text-neutral-500">
						{error}
					</p>
					<Button
						type="button"
						className="mt-5"
						onClick={() => {
							setLoading(true);
							setError(null);
							void load().finally(() => setLoading(false));
						}}
					>
						Retry
					</Button>
				</div>
			</Card>
		);
	}

	if (!result) return null;

	return (
		<div
			className={
				loading ? "space-y-6 opacity-60 pointer-events-none" : "space-y-6"
			}
		>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<LeadsFilters filters={filters} onChange={changeFilters} />
				<Button
					type="button"
					variant="outline"
					disabled={exporting}
					onClick={() => {
						void exportLeads().finally(() => setExporting(false));
					}}
				>
					<DownloadSimpleIcon size={16} />
					Export CSV
				</Button>
			</div>

			{exportError && result.leads.length > 0 ? (
				<Card role="alert" className="p-3">
					<p className="text-sm text-red-600">{exportError}</p>
				</Card>
			) : null}

			{result.leads.length === 0 ? (
				<Card className="p-10 text-center">
					<p className="text-sm font-semibold text-neutral-900">
						No leads match
					</p>
					<p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-neutral-500">
						No leads were found for this filter combination. Adjust the filters
						to widen the view.
					</p>
				</Card>
			) : (
				<>
					{/* Remount on page/filter change so row selection resets. */}
					<LeadsTable
						key={`${page}-${filters.companyFit}-${filters.titleFit}-${filters.status}`}
						leads={result.leads}
					/>
					<Pagination
						page={page}
						total={result.total}
						limit={PAGE_SIZE}
						onPageChange={setPage}
					/>
				</>
			)}
		</div>
	);
}
