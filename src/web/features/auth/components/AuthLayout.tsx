import type * as React from "react";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";

type AuthLayoutProps = {
	title: string;
	description: string;
	children: React.ReactNode;
	footer: React.ReactNode;
};

export function AuthLayout({
	title,
	description,
	children,
	footer,
}: AuthLayoutProps) {
	return (
		<div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-neutral-50 px-4 py-12">
			<div
				aria-hidden="true"
				className="pointer-events-none absolute -top-40 left-1/2 size-[32rem] -translate-x-1/2 rounded-full bg-primary/[0.06] blur-3xl"
			/>
			<div className="relative w-full max-w-md">
				<Card className="w-full max-w-md rounded-2xl shadow-lg">
					<CardHeader>
						<CardTitle className="text-xl font-semibold tracking-tight">
							{title}
						</CardTitle>
						<CardDescription className="leading-relaxed">
							{description}
						</CardDescription>
					</CardHeader>
					<CardContent>{children}</CardContent>
					<CardFooter className="border-t border-neutral-100 pt-4">
						<div className="flex w-full justify-center">{footer}</div>
					</CardFooter>
				</Card>
			</div>
		</div>
	);
}
