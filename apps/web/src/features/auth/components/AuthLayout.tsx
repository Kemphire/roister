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
		<div className="flex min-h-screen items-center justify-center bg-neutral-50 p-4">
			<Card className="w-full max-w-sm">
				<CardHeader>
					<CardTitle>{title}</CardTitle>
					<CardDescription>{description}</CardDescription>
				</CardHeader>
				<CardContent>{children}</CardContent>
				<CardFooter className="justify-center">{footer}</CardFooter>
			</Card>
		</div>
	);
}
