import type * as React from "react";
import { cn } from "@/lib/utils";

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
	variant?: "default" | "outline" | "ghost";
};

export function Button({
	variant = "default",
	className,
	...props
}: ButtonProps) {
	return (
		<button
			className={cn(
				"inline-flex h-9 w-full items-center justify-center rounded-md px-4 text-sm font-medium transition-colors",
				"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
				"disabled:pointer-events-none disabled:opacity-50",
				variant === "default" &&
					"bg-primary text-primary-foreground hover:bg-primary-hover",
				variant === "outline" &&
					"border border-neutral-300 bg-white hover:bg-neutral-100",
				variant === "ghost" && "hover:bg-neutral-100",
				className,
			)}
			{...props}
		/>
	);
}
