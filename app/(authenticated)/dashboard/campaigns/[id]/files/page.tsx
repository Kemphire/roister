"use client";

import {
	FileArrowDownIcon,
	FileCsvIcon,
	FilePdfIcon,
	FilesIcon,
	WarningCircleIcon,
} from "@phosphor-icons/react";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@/components/ui/empty";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemGroup,
	ItemMedia,
	ItemTitle,
} from "@/components/ui/item";
import {
	type CampaignFile,
	getCampaignFiles,
} from "@/features/campaign/lib/campaigns";
import { cn } from "@/lib/utils";

const FILE_META = {
	leads: {
		description: "Leads list uploaded for this campaign",
		icon: FileCsvIcon,
	},
	icp: {
		description: "Ideal customer profile document (PDF)",
		icon: FilePdfIcon,
	},
} as const;

export default function CampaignFilesPage() {
	const params = useParams<{ id: string }>();
	const id = params.id;

	const [files, setFiles] = useState<CampaignFile[] | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(true);

	const load = useCallback(async () => {
		try {
			const data = await getCampaignFiles(id);
			setFiles(data.files);
			setError(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Load files failed");
		}
	}, [id]);

	useEffect(() => {
		setLoading(true);
		setFiles(null);
		void load().finally(() => setLoading(false));
	}, [load]);

	if (error && !files) {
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
						Couldn&apos;t load files
					</p>
					<p className="mt-1 max-w-sm text-sm leading-relaxed text-neutral-500">
						{error}
					</p>
					<button
						type="button"
						className={cn(buttonVariants({ variant: "default" }), "mt-5")}
						onClick={() => {
							setLoading(true);
							void load().finally(() => setLoading(false));
						}}
					>
						Retry
					</button>
				</div>
			</Card>
		);
	}

	if (loading && !files) {
		return (
			<Card className="p-6">
				<div className="space-y-4">
					{["one", "two"].map((block) => (
						<div
							key={block}
							className="h-16 animate-pulse rounded-xl bg-neutral-100"
						/>
					))}
				</div>
			</Card>
		);
	}

	if (!files) return null;

	if (files.length === 0) {
		return (
			<Card className="border-dashed p-0">
				<Empty className="py-14">
					<EmptyHeader>
						<EmptyMedia variant="icon">
							<FilesIcon aria-hidden="true" />
						</EmptyMedia>
						<EmptyTitle>No files yet</EmptyTitle>
						<EmptyDescription>
							The leads CSV and ICP document uploaded for this campaign will
							appear here.
						</EmptyDescription>
					</EmptyHeader>
				</Empty>
			</Card>
		);
	}

	return (
		<ItemGroup className="gap-4">
			{files.map((file) => {
				const meta = FILE_META[file.kind];
				return (
					<Item
						key={file.kind}
						variant="outline"
						className="rounded-xl py-4 shadow-sm"
					>
						<ItemMedia
							variant="icon"
							className="size-10 rounded-lg border-neutral-200 bg-neutral-50 text-neutral-600"
						>
							<meta.icon aria-hidden="true" className="size-5" />
						</ItemMedia>
						<ItemContent>
							<ItemTitle className="text-sm">{file.fileName}</ItemTitle>
							<ItemDescription>{meta.description}</ItemDescription>
						</ItemContent>
						<ItemActions>
							<a
								href={file.fileUrl}
								target="_blank"
								rel="noreferrer"
								className={cn(
									buttonVariants({ variant: "outline", size: "sm" }),
								)}
							>
								<FileArrowDownIcon aria-hidden="true" className="size-4" />
								Download
							</a>
						</ItemActions>
					</Item>
				);
			})}
		</ItemGroup>
	);
}
