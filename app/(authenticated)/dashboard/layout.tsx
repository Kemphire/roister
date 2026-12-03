"use client";

import { type ReactNode, useState } from "react";
import { DashboardSidebar } from "@/features/dashboard/components/DashboardSidebar";

export default function DashboardLayout({ children }: { children: ReactNode }) {
	const [collapsed, setCollapsed] = useState(false);

	return (
		<div className="flex min-h-screen bg-neutral-50">
			<DashboardSidebar
				collapsed={collapsed}
				onToggle={() => setCollapsed((v) => !v)}
			/>
			<main className="flex-1 p-6 md:p-8">{children}</main>
		</div>
	);
}
