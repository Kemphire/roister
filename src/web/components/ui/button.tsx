import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
	[
		"inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium",
		"transition-[color,background-color,border-color,box-shadow,transform] duration-150",
		"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 focus-visible:ring-offset-white",
		"disabled:pointer-events-none disabled:opacity-50",
		"active:translate-y-px",
		"[&_svg]:pointer-events-none [&_svg]:shrink-0",
	],
	{
		variants: {
			variant: {
				default:
					"bg-primary text-primary-foreground shadow-sm hover:bg-primary-hover",
				outline:
					"border border-neutral-300 bg-white text-neutral-900 shadow-sm hover:border-neutral-400 hover:bg-neutral-50",
				ghost: "text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900",
				subtle: "bg-neutral-100 text-neutral-900 hover:bg-neutral-200/80",
				destructive: "bg-red-600 text-white shadow-sm hover:bg-red-700",
			},
			size: {
				sm: "h-8 px-3 text-xs",
				default: "h-10 px-4",
				lg: "h-11 px-6 text-base",
				icon: "h-10 w-10 p-0",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
	VariantProps<typeof buttonVariants>;

export function Button({ variant, size, className, ...props }: ButtonProps) {
	return (
		<button
			className={cn(buttonVariants({ variant, size }), className)}
			{...props}
		/>
	);
}
