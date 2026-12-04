"use client";

import { CheckIcon, CopyIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/card";

const COPIED_FEEDBACK_MS = 2000;

export function PromptCard({
	title,
	content,
}: {
	title: string;
	content: string;
}) {
	const [copied, setCopied] = useState(false);
	// Clears a pending "copied" reset when the card unmounts mid-feedback.
	const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		return () => {
			if (timeoutRef.current) clearTimeout(timeoutRef.current);
		};
	}, []);

	const copy = async () => {
		try {
			await navigator.clipboard.writeText(content);
		} catch {
			// Clipboard access can be denied (permissions/insecure context);
			// skip the visual feedback rather than surfacing an error.
			return;
		}
		setCopied(true);
		if (timeoutRef.current) clearTimeout(timeoutRef.current);
		timeoutRef.current = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
	};

	return (
		<Card className="p-6">
			<div className="flex items-center justify-between gap-4">
				<h2 className="text-lg font-semibold tracking-tight text-neutral-900">
					{title}
				</h2>
				<button
					type="button"
					onClick={() => void copy()}
					aria-label={`Copy ${title}`}
					className="inline-flex size-8 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900"
				>
					{copied ? (
						<CheckIcon size={18} className="text-emerald-600" weight="bold" />
					) : (
						<CopyIcon size={18} />
					)}
				</button>
			</div>
			<div className="scrollbar-thin mt-4 max-h-80 overflow-y-auto pr-1">
				<p className="whitespace-pre-wrap text-sm leading-relaxed text-neutral-700">
					{content}
				</p>
			</div>
		</Card>
	);
}
