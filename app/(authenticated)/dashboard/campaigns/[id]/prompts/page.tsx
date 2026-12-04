"use client";

import { WarningCircleIcon } from "@phosphor-icons/react";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PromptCard } from "@/features/campaign/components/PromptCard";
import { getCampaignPrompts } from "@/features/campaign/lib/campaigns";

const SKELETON_PROMPTS = ["company", "title"] as const;
const SKELETON_BARS = [92, 100, 96, 55] as const;

export default function CampaignPromptsPage() {
	const params = useParams<{ id: string }>();
	const id = params.id;
	const [prompts, setPrompts] = useState<{
		companyFitPrompt: string | null;
		titleFitPrompt: string | null;
	} | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(true);

	const load = useCallback(async () => {
		try {
			setPrompts(await getCampaignPrompts(id));
		} catch (err) {
			setError(err instanceof Error ? err.message : "Load prompts failed");
		}
	}, [id]);

	useEffect(() => {
		setLoading(true);
		setPrompts(null);
		void load().finally(() => setLoading(false));
	}, [load]);

	if (loading && !prompts) {
		return (
			<div className="space-y-6">
				{SKELETON_PROMPTS.map((prompt) => (
					<Card key={prompt} className="p-6">
						<div className="flex items-center justify-between">
							<div className="h-5 w-44 animate-pulse rounded-full bg-neutral-100" />
							<div className="size-8 animate-pulse rounded-lg bg-neutral-100" />
						</div>
						<div className="mt-6 space-y-4">
							{SKELETON_BARS.map((width) => (
								<div
									key={width}
									className="h-4 animate-pulse rounded-full bg-neutral-100"
									style={{ width: `${width}%` }}
								/>
							))}
						</div>
					</Card>
				))}
			</div>
		);
	}

	if (error && !prompts) {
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
						Couldn&apos;t load prompts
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
		);
	}

	if (!prompts) return null;

	const cards = [
		{ title: "Company-Fit Prompt", content: prompts.companyFitPrompt },
		{ title: "Title-Fit Prompt", content: prompts.titleFitPrompt },
	];

	if (cards.every((card) => card.content === null)) {
		return (
			<Card className="p-10 text-center">
				<p className="text-sm font-semibold text-neutral-900">No prompts yet</p>
				<p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-neutral-500">
					Prompts are generated from the ICP document during processing and will
					appear here once the campaign finishes.
				</p>
			</Card>
		);
	}

	return (
		<div className="space-y-6">
			{cards.map((card) =>
				card.content === null ? null : (
					<PromptCard
						key={card.title}
						title={card.title}
						content={card.content}
					/>
				),
			)}
		</div>
	);
}
