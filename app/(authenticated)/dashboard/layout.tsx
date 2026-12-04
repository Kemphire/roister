"use client";

import { type ReactNode, useEffect, useState } from "react";
import {
	clampSidebarWidth,
	DashboardSidebar,
	SIDEBAR_DEFAULT_WIDTH,
	SIDEBAR_WIDTH_STORAGE_KEY,
} from "@/features/dashboard/components/DashboardSidebar";

export default function DashboardLayout({ children }: { children: ReactNode }) {
	const [sidebarWidth, setSidebarWidth] = useState(SIDEBAR_DEFAULT_WIDTH);
	const [isHydrated, setIsHydrated] = useState(false);

	useEffect(() => {
		try {
			const storedWidth = window.localStorage.getItem(
				SIDEBAR_WIDTH_STORAGE_KEY,
			);

			if (storedWidth !== null) {
				const parsedWidth = Number(storedWidth);

				if (Number.isFinite(parsedWidth)) {
					setSidebarWidth(clampSidebarWidth(parsedWidth));
				}
			}
		} catch {
			// Ignore storage access errors and fall back to the default width.
		} finally {
			setIsHydrated(true);
		}
	}, []);

	useEffect(() => {
		if (!isHydrated) {
			return;
		}

		try {
			window.localStorage.setItem(
				SIDEBAR_WIDTH_STORAGE_KEY,
				String(sidebarWidth),
			);
		} catch {
			// Ignore storage access errors.
		}
	}, [isHydrated, sidebarWidth]);

	return (
		<div className="flex min-h-screen bg-neutral-50">
			<DashboardSidebar width={sidebarWidth} onWidthChange={setSidebarWidth} />
			<main className="min-w-0 flex-1 p-6 md:p-8">{children}</main>
		</div>
	);
}
