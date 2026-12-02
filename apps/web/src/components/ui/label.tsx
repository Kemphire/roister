import type * as React from "react";
import { cn } from "@/lib/utils";

export function Label({
	className,
	...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
	return (
		// biome-ignore lint/a11y/noLabelWithoutControl: htmlFor is forwarded via props at call sites
		<label
			className={cn(
				"mb-1.5 block text-sm font-medium text-neutral-700",
				className,
			)}
			{...props}
		/>
	);
}
