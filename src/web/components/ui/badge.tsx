import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
	"inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium leading-5",
	{
		variants: {
			tone: {
				neutral: "border-neutral-200 bg-neutral-50 text-neutral-700",
				primary: "border-primary/15 bg-primary/10 text-primary",
				success: "border-emerald-200 bg-emerald-50 text-emerald-700",
				info: "border-blue-200 bg-blue-50 text-blue-700",
				warning: "border-amber-200 bg-amber-50 text-amber-700",
				danger: "border-red-200 bg-red-50 text-red-700",
			},
		},
		defaultVariants: {
			tone: "neutral",
		},
	},
);

type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>["tone"]>;

const dotColors: Record<BadgeTone, string> = {
	neutral: "bg-neutral-400",
	primary: "bg-primary",
	success: "bg-emerald-500",
	info: "bg-blue-500",
	warning: "bg-amber-500",
	danger: "bg-red-500",
};

type BadgeProps = React.HTMLAttributes<HTMLSpanElement> & {
	tone?: BadgeTone;
	dot?: boolean;
};

export function Badge({
	tone = "neutral",
	dot = true,
	className,
	children,
	...props
}: BadgeProps) {
	return (
		<span className={cn(badgeVariants({ tone }), className)} {...props}>
			{dot ? (
				<span
					aria-hidden="true"
					className={cn("size-1.5 shrink-0 rounded-full", dotColors[tone])}
				/>
			) : null}
			{children}
		</span>
	);
}
