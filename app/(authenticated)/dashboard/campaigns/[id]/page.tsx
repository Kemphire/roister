"use client";

import { WarningCircleIcon } from "@phosphor-icons/react";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useCampaignContext } from "@/features/campaign/components/CampaignContext";
import { FunnelOverview } from "@/features/campaign/components/FunnelOverview";
import { ProcessingProgress } from "@/features/campaign/components/ProcessingProgress";
import { StatsRow } from "@/features/campaign/components/StatsRow";
import { StepTracker } from "@/features/campaign/components/StepTracker";
import {
	type CampaignDetail,
	type CampaignOverview,
	getCampaign,
	getCampaignOverview,
} from "@/features/campaign/lib/campaigns";

const POLL_INTERVAL_MS = 5000;

const SKELETON_BLOCKS = ["one", "two", "three"] as const;

export default function CampaignOverviewPage() {
	const params = useParams<{ id: string }>();
	const id = params.id;
	const { campaign, error: campaignError, reload } = useCampaignContext();
	// Status comes from the header's shared fetch — no duplicate detail call
	// just to decide which view to render.
	const status = campaign?.status;

	// Funnel numbers, fetched only for completed campaigns (single request).
	const [overview, setOverview] = useState<CampaignOverview | null>(null);
	const [overviewError, setOverviewError] = useState<string | null>(null);
	const [overviewLoading, setOverviewLoading] = useState(false);
	// Prevents overlapping fetches; a slow response can never overwrite newer data.
	const overviewInFlight = useRef(false);

	const loadOverview = useCallback(async () => {
		if (overviewInFlight.current) return;
		overviewInFlight.current = true;
		setOverview(null);
		setOverviewError(null);
		setOverviewLoading(true);
		try {
			setOverview(await getCampaignOverview(id));
		} catch (err) {
			setOverviewError(
				err instanceof Error ? err.message : "Load overview failed",
			);
		} finally {
			overviewInFlight.current = false;
			setOverviewLoading(false);
		}
	}, [id]);

	useEffect(() => {
		if (status !== "completed") return;
		void loadOverview();
	}, [status, loadOverview]);

	// Pipeline view for in-flight campaigns; polls until the status settles.
	const [detail, setDetail] = useState<CampaignDetail | null>(null);
	const [detailError, setDetailError] = useState<string | null>(null);
	// Prevents overlapping polls; a slow response can never overwrite newer data.
	const inFlight = useRef(false);

	const loadDetail = useCallback(async () => {
		if (inFlight.current) return;
		inFlight.current = true;
		try {
			setDetail(await getCampaign(id));
			setDetailError(null);
		} catch (err) {
			setDetailError(
				err instanceof Error ? err.message : "Load campaign failed",
			);
		} finally {
			inFlight.current = false;
		}
	}, [id]);

	useEffect(() => {
		if (!status || status === "completed") return;
		setDetail(null);
		void loadDetail();
	}, [status, loadDetail]);

	// Poll only while the campaign is still moving through the pipeline;
	// swaps state in place — no navigation, no reload, no skeleton flash.
	const liveStatus = detail?.campaign.status;
	const shouldPoll = liveStatus === "processing" || liveStatus === "pending";
	useEffect(() => {
		if (!shouldPoll) return;
		const interval = setInterval(() => void loadDetail(), POLL_INTERVAL_MS);
		return () => clearInterval(interval);
	}, [shouldPoll, loadDetail]);

	// The poll observed the pipeline finishing: refresh the shared header
	// state so the badge updates and this page switches to the funnel view.
	useEffect(() => {
		if (liveStatus === "completed" && status && status !== "completed") {
			reload();
		}
	}, [liveStatus, status, reload]);

	if (campaignError && !campaign) {
		return (
			<ErrorCard
				title="Couldn't load campaign"
				message={campaignError}
				onRetry={reload}
			/>
		);
	}

	// Status unknown yet (header fetch in flight) — show the generic skeleton.
	if (!status) return <Skeleton />;

	if (status === "completed") {
		if (overview) return <FunnelOverview overview={overview.overview} />;
		if (overviewError && !overviewLoading) {
			return (
				<ErrorCard
					title="Couldn't load overview"
					message={overviewError}
					onRetry={() => void loadOverview()}
				/>
			);
		}
		return <Skeleton />;
	}

	if (detailError && !detail) {
		return (
			<ErrorCard
				title="Couldn't load campaign"
				message={detailError}
				onRetry={() => {
					setDetailError(null);
					void loadDetail();
				}}
			/>
		);
	}
	if (!detail) return <Skeleton />;

	return (
		<div className="space-y-6">
			<Card className="p-6 pb-7">
				<StepTracker steps={detail.steps} />
			</Card>
			<ProcessingProgress
				status={detail.campaign.status}
				progress={detail.progress}
			/>
			<StatsRow stats={detail.stats} />
		</div>
	);
}

function Skeleton() {
	return (
		<div className="space-y-6">
			{SKELETON_BLOCKS.map((block) => (
				<Card key={block} className="p-5">
					<div className="h-20 animate-pulse rounded-lg bg-neutral-100" />
				</Card>
			))}
		</div>
	);
}

function ErrorCard({
	title,
	message,
	onRetry,
}: {
	title: string;
	message: string;
	onRetry: () => void;
}) {
	return (
		<Card className="overflow-hidden p-0">
			<div
				role="alert"
				className="flex flex-col items-center px-6 py-16 text-center"
			>
				<span className="flex size-12 items-center justify-center rounded-full bg-red-50 text-red-600">
					<WarningCircleIcon size={22} />
				</span>
				<p className="mt-4 text-sm font-semibold text-neutral-900">{title}</p>
				<p className="mt-1 max-w-sm text-sm leading-relaxed text-neutral-500">
					{message}
				</p>
				<Button type="button" className="mt-5" onClick={onRetry}>
					Retry
				</Button>
			</div>
		</Card>
	);
}
