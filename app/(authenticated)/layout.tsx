"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { getSession, type SessionUser } from "@/features/auth/lib/session";

export default function AuthenticatedLayout({
	children,
}: {
	children: ReactNode;
}) {
	const router = useRouter();
	const [user, setUser] = useState<SessionUser | null>(null);
	const [pending, setPending] = useState(true);

	useEffect(() => {
		let cancelled = false;
		void getSession().then((sessionUser) => {
			if (cancelled) return;
			if (!sessionUser) {
				setPending(false);
				router.replace("/login");
				return;
			}
			setUser(sessionUser);
			setPending(false);
		});
		return () => {
			cancelled = true;
		};
	}, [router]);

	if (pending) {
		return <AuthPending />;
	}

	if (!user) {
		return <AuthPending />;
	}

	return <>{children}</>;
}

function AuthPending() {
	return (
		<div className="flex min-h-screen items-center justify-center bg-neutral-50">
			<p className="text-sm text-neutral-500">Loading…</p>
		</div>
	);
}
