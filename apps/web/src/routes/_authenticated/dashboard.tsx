import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useState } from "react";
import { DashboardSidebar } from "@/features/dashboard/components/DashboardSidebar";

export const Route = createFileRoute("/_authenticated/dashboard")({
	component: DashboardLayout,
});

function DashboardLayout() {
	const [collapsed, setCollapsed] = useState(false);

	return (
		<div className="flex min-h-screen bg-neutral-50">
			<DashboardSidebar
				collapsed={collapsed}
				onToggle={() => setCollapsed((v) => !v)}
			/>
			<main className="flex-1 p-6 md:p-8">
				<Outlet />
			</main>
		</div>
	);
}
