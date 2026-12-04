"use client";

import type { Campaign } from "@db/schema/campaign";
import { WarningCircleIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProcessingProgress } from "@/features/campaign/components/ProcessingProgress";
import { StatsRow } from "@/features/campaign/components/StatsRow";
import { StepTracker } from "@/features/campaign/components/StepTracker";
import {
	type CampaignDetail,
	getCampaign,
} from "@/features/campaign/lib/campaigns";

const POLL_INTERVAL_MS = 5000;

const statusTones: Record<
	Campaign["status"],
	"neutral" | "primary" | "success" | "info" | "warning" | "danger"
> = {
	completed: "success",
	processing: "info",
	pending: "warning",
	paused: "neutral",
	failed: "danger",
};

const SKELETON_BLOCKS = ["one", "two", "three"] as const;

export default function CampaignDetailPage() {
	const params = useParams<{ id: string }>();
	const id = params.id;

	const [detail, setDetail] = useState<CampaignDetail | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(true);
	// Prevents overlapping polls; a slow response can never overwrite newer data.
	const inFlight = useRef(false);

	const load = useCallback(async () => {
		if (inFlight.current) return;
		inFlight.current = true;
		try {
			const data = await getCampaign(id);
			setDetail(data);
			setError(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Load campaign failed");
		} finally {
			inFlight.current = false;
		}
	}, [id]);

	useEffect(() => {
		setLoading(true);
		setDetail(null);
		void load().finally(() => setLoading(false));
	}, [load]);

	// Poll only while the campaign is still moving through the pipeline;
	// swaps state in place — no navigation, no reload, no skeleton flash.
	const status = detail?.campaign.status;
	const shouldPoll = status === "processing" || status === "pending";
	useEffect(() => {
		if (!shouldPoll) return;
		const interval = setInterval(() => void load(), POLL_INTERVAL_MS);
		return () => clearInterval(interval);
	}, [shouldPoll, load]);

	const statusBadge = detail ? (
		<Badge tone={statusTones[detail.campaign.status]} className="capitalize">
			{detail.campaign.status}
		</Badge>
	) : null;

	return (
		<div>
			<Link
				href="/dashboard"
				className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-neutral-500 transition-colors hover:text-neutral-900"
			>
				<svg
					aria-hidden="true"
					viewBox="0 0 16 16"
					className="size-3.5"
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
				Campaigns
			</Link>

			{error && !detail ? (
				<Card className="mt-6 overflow-hidden p-0">
					<div
						role="alert"
						className="flex flex-col items-center px-6 py-16 text-center"
					>
						<span className="flex size-12 items-center justify-center rounded-full bg-red-50 text-red-600">
							<WarningCircleIcon size={22} />
						</span>
						<p className="mt-4 text-sm font-semibold text-neutral-900">
							Couldn&apos;t load campaign
						</p>
						<p className="mt-1 max-w-sm text-sm leading-relaxed text-neutral-500">
							{error}
						</p>
						<Button
							type="button"
							className="mt-5"
							onClick={() => {
								setLoading(true);
								void load().finally(() => setLoading(false));
							}}
						>
							Retry
						</Button>
					</div>
				</Card>
			) : loading && !detail ? (
				<div className="mt-8 space-y-6">
					<div className="h-8 w-72 animate-pulse rounded-full bg-neutral-100" />
					{SKELETON_BLOCKS.map((block) => (
						<Card key={block} className="p-5">
							<div className="h-20 animate-pulse rounded-lg bg-neutral-100" />
						</Card>
					))}
				</div>
			) : detail ? (
				<>
					<div className="mt-4 flex flex-wrap items-center gap-3">
						<h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
							{detail.campaign.name}
						</h1>
						{statusBadge}
					</div>

					<div className="mt-6 space-y-6">
						<Card className="p-6 pb-7">
							<StepTracker steps={detail.steps} />
						</Card>
						<ProcessingProgress
							status={detail.campaign.status}
							progress={detail.progress}
						/>
						<StatsRow stats={detail.stats} />
					</div>
				</>
			) : null}
		</div>
	);
}
