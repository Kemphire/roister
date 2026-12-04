"use client";

import type { Campaign } from "@db/schema/campaign";
import { PlusIcon, StackIcon, WarningCircleIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
	deleteCampaign,
	listCampaigns,
	pauseCampaign,
	resumeCampaign,
} from "@/features/campaign/lib/campaigns";
import { CampaignRowMenu } from "@/features/dashboard/components/CampaignRowMenu";
import { cn } from "@/lib/utils";

const statusStyles: Record<
	Campaign["status"],
	"neutral" | "primary" | "success" | "info" | "warning" | "danger"
> = {
	completed: "success",
	processing: "info",
	pending: "warning",
	paused: "neutral",
	failed: "danger",
};

const SKELETON_ROWS = ["one", "two", "three", "four", "five"] as const;

export default function DashboardPage() {
	const [rows, setRows] = useState<Campaign[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [actionError, setActionError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		async function fetchCampaigns() {
			setLoading(true);
			setError(null);
			try {
				const res = await listCampaigns(1, 10);
				if (!cancelled) setRows(res.campaigns);
			} catch (err) {
				if (!cancelled)
					setError(
						err instanceof Error ? err.message : "List campaigns failed",
					);
			} finally {
				if (!cancelled) setLoading(false);
			}
		}
		void fetchCampaigns();
		return () => {
			cancelled = true;
		};
	}, []);

	async function handlePause(id: string): Promise<void> {
		setActionError(null);
		try {
			const updated = await pauseCampaign(id);
			setRows((rows) => rows.map((row) => (row.id === id ? updated : row)));
		} catch (err) {
			setActionError(
				err instanceof Error ? err.message : "Pause campaign failed",
			);
		}
	}

	async function handleResume(id: string): Promise<void> {
		setActionError(null);
		try {
			const updated = await resumeCampaign(id);
			setRows((rows) => rows.map((row) => (row.id === id ? updated : row)));
		} catch (err) {
			setActionError(
				err instanceof Error ? err.message : "Resume campaign failed",
			);
		}
	}

	async function handleDelete(id: string): Promise<void> {
		setActionError(null);
		try {
			await deleteCampaign(id);
			setRows((rows) => rows.filter((row) => row.id !== id));
		} catch (err) {
			setActionError(
				err instanceof Error ? err.message : "Delete campaign failed",
			);
		}
	}

	return (
		<div>
			<PageHeader
				title="Campaigns"
				description="Track the outreach campaigns you have launched and where each one stands."
				actions={
					<Link href="/dashboard/create-campaign" className={buttonVariants()}>
						<PlusIcon size={16} />
						Create Campaign
					</Link>
				}
			/>
			{error ? (
				<Card className="mt-6 overflow-hidden p-0">
					<div
						role="alert"
						className="flex flex-col items-center px-6 py-16 text-center"
					>
						<span className="flex size-12 items-center justify-center rounded-full bg-red-50 text-red-600">
							<WarningCircleIcon size={22} />
						</span>
						<p className="mt-4 text-sm font-semibold text-neutral-900">
							Couldn't load campaigns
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
								void listCampaigns(1, 10)
									.then((res) => setRows(res.campaigns))
									.catch((err: unknown) =>
										setError(
											err instanceof Error
												? err.message
												: "List campaigns failed",
										),
									)
									.finally(() => setLoading(false));
							}}
						>
							Retry
						</Button>
					</div>
				</Card>
			) : (
				<>
					{actionError ? (
						<p
							role="alert"
							className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
						>
							{actionError}
						</p>
					) : null}
					<Card className="mt-6 overflow-hidden p-0">
						<div className="overflow-x-auto">
							<table className="w-full text-left text-sm">
								<thead className="border-b border-neutral-200 bg-neutral-50/70">
									<tr>
										<th
											scope="col"
											className="px-5 py-3 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-neutral-500"
										>
											Campaign name
										</th>
										<th
											scope="col"
											className="px-5 py-3 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-neutral-500"
										>
											Leads
										</th>
										<th
											scope="col"
											className="px-5 py-3 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-neutral-500"
										>
											Status
										</th>
										<th
											scope="col"
											className="px-5 py-3 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-neutral-500"
										>
											Created
										</th>
										<th scope="col" className="w-14 px-5 py-3">
											<span className="sr-only">Actions</span>
										</th>
									</tr>
								</thead>
								<tbody>
									{loading ? (
										SKELETON_ROWS.map((row) => (
											<tr
												key={row}
												className="border-b border-neutral-100 last:border-0"
											>
												<td className="px-5 py-3.5">
													<div className="flex items-center gap-3">
														<div className="size-8 shrink-0 animate-pulse rounded-lg bg-neutral-100" />
														<div className="h-3.5 w-40 animate-pulse rounded-full bg-neutral-100" />
													</div>
												</td>
												<td className="px-5 py-3.5">
													<div className="h-3.5 w-6 animate-pulse rounded-full bg-neutral-100" />
												</td>
												<td className="px-5 py-3.5">
													<div className="h-5 w-20 animate-pulse rounded-full bg-neutral-100" />
												</td>
												<td className="px-5 py-3.5">
													<div className="h-3.5 w-24 animate-pulse rounded-full bg-neutral-100" />
												</td>
												<td className="px-5 py-3.5">
													<div className="ml-auto size-8 animate-pulse rounded-md bg-neutral-100" />
												</td>
											</tr>
										))
									) : rows.length === 0 ? (
										<tr>
											<td colSpan={5} className="px-6 py-16">
												<div className="flex flex-col items-center text-center">
													<span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
														<StackIcon size={22} />
													</span>
													<p className="mt-4 text-sm font-semibold text-neutral-900">
														No campaigns yet
													</p>
													<p className="mt-1 max-w-sm text-sm leading-relaxed text-neutral-500">
														Create your first campaign to start importing leads
														and running fit checks.
													</p>
													<Link
														href="/dashboard/create-campaign"
														className={cn(
															buttonVariants({ size: "sm" }),
															"mt-5",
														)}
													>
														<PlusIcon size={14} />
														Create campaign
													</Link>
												</div>
											</td>
										</tr>
									) : (
										rows.map((campaign) => (
											<tr
												key={campaign.id}
												className="border-b border-neutral-100 transition-colors last:border-0 hover:bg-neutral-50/60"
											>
												<td className="px-5 py-3.5">
													<div className="flex items-center gap-3">
														<span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 font-mono text-xs font-semibold uppercase text-primary">
															{campaign.name.trim().charAt(0).toUpperCase() ||
																"?"}
														</span>
														<Link
															href={`/dashboard/campaigns/${campaign.id}`}
															className="min-w-0 truncate font-medium text-neutral-900 transition-colors hover:text-primary"
														>
															{campaign.name}
														</Link>
													</div>
												</td>
												<td className="px-5 py-3.5 text-neutral-400">—</td>
												<td className="px-5 py-3.5">
													<Badge
														tone={statusStyles[campaign.status]}
														className="capitalize"
													>
														{campaign.status}
													</Badge>
												</td>
												<td className="px-5 py-3.5 font-mono text-xs tabular-nums text-neutral-500">
													{new Date(campaign.createdAt).toLocaleDateString(
														"en-US",
														{ month: "short", day: "numeric", year: "numeric" },
													)}
												</td>
												<td className="px-5 py-3.5 text-right">
													<CampaignRowMenu
														campaign={campaign}
														onPause={handlePause}
														onResume={handleResume}
														onDelete={handleDelete}
													/>
												</td>
											</tr>
										))
									)}
								</tbody>
							</table>
						</div>
					</Card>
				</>
			)}
		</div>
	);
}
