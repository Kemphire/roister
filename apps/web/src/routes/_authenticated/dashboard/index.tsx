import { DotsThreeVerticalIcon, PlusIcon } from "@phosphor-icons/react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { Campaign } from "@roister/server/src/db/schema/campaign.js";
import { listCampaigns } from "@/features/campaign/lib/campaigns";

export const Route = createFileRoute("/_authenticated/dashboard/")({
	component: CampaignsPage,
});

const statusStyles: Record<Campaign["status"], string> = {
	completed: "bg-green-100 text-green-800",
	processing: "bg-blue-100 text-blue-800",
	pending: "bg-amber-100 text-amber-800",
	paused: "bg-neutral-100 text-neutral-600",
	failed: "bg-red-100 text-red-800",
};

function CampaignsPage() {
	const [rows, setRows] = useState<Campaign[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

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

	return (
		<div>
			<div className="flex items-center justify-between">
				<h1 className="text-xl font-semibold">Campaigns</h1>
				<Link
					to="/dashboard/createCampaign"
					className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
				>
					<PlusIcon size={16} />
					Create Campaign
				</Link>
			</div>
			<Card className="mt-4 overflow-hidden p-0">
				{error ? (
					<div role="alert" className="space-y-2 px-4 py-6 text-center">
						<p className="text-sm text-red-600">{error}</p>
						<button
							type="button"
							className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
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
						</button>
					</div>
				) : (
					<table className="w-full text-left text-sm">
						<thead>
							<tr className="border-b border-neutral-200 text-neutral-500">
								<th className="px-4 py-3 font-medium">Campaign Name</th>
								<th className="px-4 py-3 font-medium">Leads</th>
								<th className="px-4 py-3 font-medium">Status</th>
								<th className="px-4 py-3 font-medium">Created</th>
								<th className="w-12 px-4 py-3">
									<span className="sr-only">Actions</span>
								</th>
							</tr>
						</thead>
						<tbody>
							{loading ? (
								<tr className="border-b border-neutral-100 last:border-0">
									<td
										colSpan={5}
										className="px-4 py-6 text-center text-neutral-500"
									>
										Loading…
									</td>
								</tr>
							) : rows.length === 0 ? (
								<tr className="border-b border-neutral-100 last:border-0">
									<td
										colSpan={5}
										className="px-4 py-6 text-center text-neutral-500"
									>
										No campaigns yet
									</td>
								</tr>
							) : (
								rows.map((campaign) => (
									<tr
										key={campaign.id}
										className="border-b border-neutral-100 last:border-0"
									>
										<td className="px-4 py-3 font-medium">{campaign.name}</td>
										<td className="px-4 py-3 text-neutral-600">—</td>
										<td className="px-4 py-3">
											<span
												className={cn(
													"inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize",
													statusStyles[campaign.status],
												)}
											>
												{campaign.status}
											</span>
										</td>
										<td className="px-4 py-3 text-neutral-600">
											{new Date(campaign.createdAt).toLocaleDateString(
												"en-US",
												{ month: "short", day: "numeric", year: "numeric" },
											)}
										</td>
										<td className="px-4 py-3 text-right">
											<button
												type="button"
												aria-label={`Actions for ${campaign.name}`}
												className="inline-flex items-center justify-center rounded-md p-1.5 text-neutral-500 hover:bg-neutral-100"
											>
												<DotsThreeVerticalIcon size={16} />
											</button>
										</td>
									</tr>
								))
							)}
						</tbody>
					</table>
				)}
			</Card>
		</div>
	);
}
