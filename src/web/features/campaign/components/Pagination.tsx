"use client";

import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

type PageItem = number | "ellipsis";

/** First page, last page, and current ± 1, with "…" markers across gaps. */
function pageItems(page: number, totalPages: number): PageItem[] {
	if (totalPages <= 7) {
		return Array.from({ length: totalPages }, (_, index) => index + 1);
	}

	const wanted = new Set(
		[1, totalPages, page - 1, page, page + 1].filter(
			(candidate) => candidate >= 1 && candidate <= totalPages,
		),
	);
	const sorted = [...wanted].sort((a, b) => a - b);

	const items: PageItem[] = [];
	for (const [index, candidate] of sorted.entries()) {
		if (index > 0 && candidate - sorted[index - 1] > 1) {
			items.push("ellipsis");
		}
		items.push(candidate);
	}
	return items;
}

function PageButton({
	page,
	current,
	onPageChange,
	children,
	label,
	disabled = false,
}: {
	page?: number;
	current?: boolean;
	onPageChange: (page: number) => void;
	children: React.ReactNode;
	label: string;
	disabled?: boolean;
}) {
	return (
		<button
			type="button"
			aria-label={label}
			aria-current={current ? "page" : undefined}
			disabled={disabled}
			onClick={() => page !== undefined && onPageChange(page)}
			className={cn(
				"inline-flex size-9 items-center justify-center rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
				current
					? "bg-primary/10 text-primary"
					: "text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900",
				disabled && "pointer-events-none opacity-40",
			)}
		>
			{children}
		</button>
	);
}

export function Pagination({
	page,
	total,
	limit,
	onPageChange,
}: {
	page: number;
	total: number;
	limit: number;
	onPageChange: (page: number) => void;
}) {
	const totalPages = Math.max(1, Math.ceil(total / limit));
	const firstRow = total === 0 ? 0 : (page - 1) * limit + 1;
	const lastRow = Math.min(page * limit, total);

	return (
		<nav
			aria-label="Leads pagination"
			className="flex flex-wrap items-center justify-between gap-4"
		>
			<div className="flex items-center gap-1">
				<PageButton
					page={page - 1}
					onPageChange={onPageChange}
					label="Previous page"
					disabled={page <= 1}
				>
					<CaretLeftIcon size={16} />
				</PageButton>
				{pageItems(page, totalPages).map((item, index) =>
					item === "ellipsis" ? (
						<span
							// biome-ignore lint/suspicious/noArrayIndexKey: ellipsis markers are indistinguishable
							key={`ellipsis-${index}`}
							aria-hidden="true"
							className="inline-flex size-9 items-center justify-center text-sm text-neutral-400"
						>
							&hellip;
						</span>
					) : (
						<PageButton
							key={item}
							page={item}
							current={item === page}
							onPageChange={onPageChange}
							label={`Page ${item}`}
						>
							{item}
						</PageButton>
					),
				)}
				<PageButton
					page={page + 1}
					onPageChange={onPageChange}
					label="Next page"
					disabled={page >= totalPages}
				>
					<CaretRightIcon size={16} />
				</PageButton>
			</div>
			<p className="text-sm tabular-nums text-neutral-500">
				{firstRow}&ndash;{lastRow} of {total.toLocaleString("en-IN")}
			</p>
		</nav>
	);
}
