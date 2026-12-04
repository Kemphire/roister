import type * as React from "react";
import { cn } from "@/lib/utils";

export function Input({
	className,
	...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
	return (
		<input
			className={cn(
				"flex h-10 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm text-neutral-900 shadow-sm",
				"transition-[border-color,box-shadow] placeholder:text-neutral-400",
				"hover:border-neutral-400",
				"focus-visible:border-primary/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/10",
				"disabled:cursor-not-allowed disabled:bg-neutral-50 disabled:opacity-60",
				className,
			)}
			{...props}
		/>
	);
}
