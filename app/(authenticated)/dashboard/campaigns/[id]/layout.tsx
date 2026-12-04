"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import {
	type ReactNode,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { Badge } from "@/components/ui/badge";
import { CampaignProvider } from "@/features/campaign/components/CampaignContext";
import {
	type CampaignDetail,
	getCampaign,
} from "@/features/campaign/lib/campaigns";
import { campaignStatusTones } from "@/features/campaign/lib/status";
import { cn } from "@/lib/utils";

const TABS = [
	{ label: "Overview", segment: "" },
	{ label: "Prompts", segment: "prompts" },
	{ label: "Files", segment: "files" },
	{ label: "Leads", segment: "leads" },
] as const;

export default function CampaignLayout({ children }: { children: ReactNode }) {
	const params = useParams<{ id: string }>();
	const id = params.id;
	const pathname = usePathname();

	const [campaign, setCampaign] = useState<CampaignDetail["campaign"] | null>(
		null,
	);
	const [error, setError] = useState<string | null>(null);
	// Prevents overlapping fetches; a slow response can never overwrite newer data.
	const inFlight = useRef(false);

	const load = useCallback(async () => {
		if (inFlight.current) return;
		inFlight.current = true;
		try {
			const data = await getCampaign(id);
			setCampaign(data.campaign);
			setError(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Load campaign failed");
		} finally {
			inFlight.current = false;
		}
	}, [id]);

	useEffect(() => {
		setCampaign(null);
		setError(null);
		void load();
	}, [load]);

	const base = `/dashboard/campaigns/${id}`;
	const isActive = (segment: string) =>
		segment === ""
			? pathname === base
			: pathname.startsWith(`${base}/${segment}`);

	return (
		<CampaignProvider value={{ campaign, error, reload: load }}>
			<div>
				<div className="flex items-center gap-3">
					<Link
						href="/dashboard"
						aria-label="Back to campaigns"
						className="inline-flex size-8 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900"
					>
						<svg
							aria-hidden="true"
							viewBox="0 0 16 16"
							className="size-4"
							fill="none"
							stroke="currentColor"
							strokeWidth="1.5"
						>
							<path
								d="M10 3 5 8l5 5"
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
						</svg>
					</Link>

					{campaign ? (
						<>
							<h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
								{campaign.name}
							</h1>
							<Badge
								tone={campaignStatusTones[campaign.status]}
								className="ml-auto capitalize"
							>
								{campaign.status}
							</Badge>
						</>
					) : (
						<>
							<div className="h-8 w-72 animate-pulse rounded-full bg-neutral-100" />
							<div className="ml-auto h-6 w-24 animate-pulse rounded-full bg-neutral-100" />
						</>
					)}
				</div>

				<nav className="mt-5 flex gap-6 border-b border-neutral-200">
					{TABS.map(({ label, segment }) => {
						const active = isActive(segment);
						return (
							<Link
								key={segment || "overview"}
								href={segment ? `${base}/${segment}` : base}
								className={cn(
									"relative pb-3 text-sm font-medium transition-colors",
									active
										? "text-primary"
										: "text-neutral-500 hover:text-neutral-900",
								)}
							>
								{label}
								{active ? (
									<span
										aria-hidden="true"
										className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-primary"
									/>
								) : null}
							</Link>
						);
					})}
				</nav>

				<div className="mt-6">{children}</div>
			</div>
		</CampaignProvider>
	);
}
