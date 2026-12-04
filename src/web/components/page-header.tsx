import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type PageHeaderProps = {
	eyebrow?: string;
	title: string;
	description?: string;
	actions?: ReactNode;
	backHref?: string;
	backLabel?: string;
	className?: string;
};

export function PageHeader({
	eyebrow,
	title,
	description,
	actions,
	backHref,
	backLabel = "Back",
	className,
}: PageHeaderProps) {
	return (
		<div className={cn("flex flex-col gap-4", className)}>
			{backHref ? (
				<Link
					href={backHref}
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
					{backLabel}
				</Link>
			) : null}
			<div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
				<div className="min-w-0">
					{eyebrow ? (
						<p className="mb-1.5 font-mono text-xs font-medium uppercase tracking-[0.14em] text-neutral-500">
							{eyebrow}
						</p>
					) : null}
					<h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
						{title}
					</h1>
					{description ? (
						<p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-neutral-500">
							{description}
						</p>
					) : null}
				</div>
				{actions ? (
					<div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
						{actions}
					</div>
				) : null}
			</div>
		</div>
	);
}
