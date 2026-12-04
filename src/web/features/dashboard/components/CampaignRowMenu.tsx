"use client";

import { Menu } from "@base-ui/react/menu";
import type { Campaign } from "@db/schema/campaign";
import {
	DotsThreeVerticalIcon,
	PauseIcon,
	PlayIcon,
	TrashIcon,
} from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type CampaignRowMenuProps = {
	campaign: Campaign;
	onPause: (id: string) => Promise<void>;
	onResume: (id: string) => Promise<void>;
	onDelete: (id: string) => Promise<void>;
};

type PendingAction = "pause" | "resume" | "delete";

const popupClass =
	"z-50 w-44 origin-[var(--transform-origin)] rounded-lg border border-neutral-200 bg-white p-1 shadow-lg outline-hidden transition-[transform,opacity] duration-100 ease-out data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0";

const itemBase =
	"flex w-full cursor-default items-center gap-2 rounded-md px-3 py-2 text-sm select-none data-highlighted:bg-neutral-100";

const itemClass = cn(itemBase, "text-neutral-700");

const itemDisabledClass =
	"data-disabled:pointer-events-none data-disabled:opacity-50";

const deleteItemClass = cn(itemBase, "text-red-600 data-highlighted:bg-red-50");

export function CampaignRowMenu({
	campaign,
	onPause,
	onResume,
	onDelete,
}: CampaignRowMenuProps) {
	const [open, setOpen] = useState(false);
	const [confirmingDelete, setConfirmingDelete] = useState(false);
	const [pendingAction, setPendingAction] = useState<PendingAction | null>(
		null,
	);
	const cancelButtonRef = useRef<HTMLDivElement>(null);

	const canPause =
		campaign.status === "processing" || campaign.status === "pending";
	const canResume = campaign.status === "paused";
	const isPending = pendingAction !== null;

	useEffect(() => {
		if (confirmingDelete) {
			cancelButtonRef.current?.focus();
		}
	}, [confirmingDelete]);

	const handleOpenChange = (nextOpen: boolean) => {
		setOpen(nextOpen);

		if (!nextOpen) {
			setConfirmingDelete(false);
			setPendingAction(null);
		}
	};

	const runAction = async (action: PendingAction, run: () => Promise<void>) => {
		setPendingAction(action);

		try {
			await run();
		} finally {
			setPendingAction(null);
			setConfirmingDelete(false);
			setOpen(false);
		}
	};

	const handlePause = () => {
		void runAction("pause", () => onPause(campaign.id));
	};

	const handleResume = () => {
		void runAction("resume", () => onResume(campaign.id));
	};

	const handleDelete = () => {
		void runAction("delete", () => onDelete(campaign.id));
	};

	return (
		<Menu.Root open={open} onOpenChange={handleOpenChange}>
			<Menu.Trigger
				render={
					<Button
						type="button"
						variant="ghost"
						size="icon"
						aria-label={`Actions for ${campaign.name}`}
						className="size-8 text-neutral-400 hover:text-neutral-700"
					/>
				}
			>
				<DotsThreeVerticalIcon size={16} />
			</Menu.Trigger>
			<Menu.Portal>
				<Menu.Positioner align="end" sideOffset={4} className="outline-hidden">
					<Menu.Popup className={popupClass}>
						{confirmingDelete ? (
							<div className="px-2 py-1.5">
								<p className="text-sm font-medium text-neutral-900">
									Delete campaign?
								</p>
								<div className="mt-2 flex gap-2">
									<Menu.Item
										ref={cancelButtonRef}
										closeOnClick={false}
										disabled={isPending}
										className={cn(
											itemClass,
											itemDisabledClass,
											"flex-1 justify-center px-2",
										)}
										onClick={() => setConfirmingDelete(false)}
									>
										Cancel
									</Menu.Item>
									<Menu.Item
										closeOnClick={false}
										disabled={isPending}
										className={cn(
											deleteItemClass,
											itemDisabledClass,
											"flex-1 justify-center px-2",
										)}
										onClick={handleDelete}
									>
										{pendingAction === "delete" ? "Deleting…" : "Delete"}
									</Menu.Item>
								</div>
							</div>
						) : (
							<>
								{canPause ? (
									<Menu.Item
										closeOnClick={false}
										disabled={isPending}
										className={cn(itemClass, itemDisabledClass)}
										onClick={handlePause}
									>
										<PauseIcon size={16} />
										{pendingAction === "pause" ? "Pausing…" : "Pause"}
									</Menu.Item>
								) : null}
								{canResume ? (
									<Menu.Item
										closeOnClick={false}
										disabled={isPending}
										className={cn(itemClass, itemDisabledClass)}
										onClick={handleResume}
									>
										<PlayIcon size={16} />
										{pendingAction === "resume" ? "Resuming…" : "Resume"}
									</Menu.Item>
								) : null}
								<Menu.Item
									closeOnClick={false}
									disabled={isPending}
									className={cn(deleteItemClass, itemDisabledClass)}
									onClick={() => setConfirmingDelete(true)}
								>
									<TrashIcon size={16} />
									Delete
								</Menu.Item>
							</>
						)}
					</Menu.Popup>
				</Menu.Positioner>
			</Menu.Portal>
		</Menu.Root>
	);
}
