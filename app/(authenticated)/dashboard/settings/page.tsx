"use client";

import { SignOutIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { logout } from "@/features/auth/lib/auth";
import { invalidateSession } from "@/features/auth/lib/session";

export default function SettingsPage() {
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	function handleLogout() {
		setSubmitting(true);
		setError(null);
		logout()
			.then(() => {
				invalidateSession();
				window.location.assign("/login");
			})
			.catch((err: unknown) => {
				setError(err instanceof Error ? err.message : "Logout failed");
				setSubmitting(false);
			});
	}

	return (
		<div>
			<PageHeader
				title="Settings"
				description="Manage your account and application preferences."
			/>
			<Card className="mt-6 p-6">
				<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<div>
						<p className="text-sm font-semibold text-neutral-900">Log out</p>
						<p className="mt-1 text-sm leading-relaxed text-neutral-500">
							End your session and sign back in to continue.
						</p>
					</div>
					<Button
						type="button"
						variant="destructive"
						disabled={submitting}
						onClick={handleLogout}
					>
						<SignOutIcon size={16} />
						{submitting ? "Logging out…" : "Log out"}
					</Button>
				</div>
				{error ? (
					<p
						role="alert"
						className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
					>
						{error}
					</p>
				) : null}
			</Card>
		</div>
	);
}
