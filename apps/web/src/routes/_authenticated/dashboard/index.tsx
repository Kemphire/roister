import { DotsThreeVerticalIcon, PlusIcon } from "@phosphor-icons/react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/dashboard/")({
	component: CampaignsPage,
});

type Campaign = {
	name: string;
	leads: string;
	status: "Completed" | "Processing";
	created: string;
};

const CAMPAIGNS: Campaign[] = [
	{
		name: "Honeybadger – Tech",
		leads: "12,430",
		status: "Completed",
		created: "Nov 29, 2026",
	},
	{
		name: "UQ – Higher Ed",
		leads: "8,215",
		status: "Processing",
		created: "Nov 28, 2026",
	},
	{
		name: "Market Veep – MFG",
		leads: "4,982",
		status: "Completed",
		created: "Nov 25, 2026",
	},
];

const statusStyles: Record<Campaign["status"], string> = {
	Completed: "bg-green-100 text-green-800",
	Processing: "bg-blue-100 text-blue-800",
};

function CampaignsPage() {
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
						{CAMPAIGNS.map((campaign) => (
							<tr
								key={campaign.name}
								className="border-b border-neutral-100 last:border-0"
							>
								<td className="px-4 py-3 font-medium">{campaign.name}</td>
								<td className="px-4 py-3 text-neutral-600">{campaign.leads}</td>
								<td className="px-4 py-3">
									<span
										className={cn(
											"inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium",
											statusStyles[campaign.status],
										)}
									>
										{campaign.status}
									</span>
								</td>
								<td className="px-4 py-3 text-neutral-600">
									{campaign.created}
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
						))}
					</tbody>
				</table>
			</Card>
		</div>
	);
}
