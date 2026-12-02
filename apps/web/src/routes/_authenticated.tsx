import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { getSession } from "@/features/auth/lib/session";

export const Route = createFileRoute("/_authenticated")({
	beforeLoad: async () => {
		const user = await getSession();
		if (!user) {
			throw redirect({ to: "/login" });
		}
		return { user };
	},
	pendingComponent: AuthPending,
	component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
	return <Outlet />;
}

function AuthPending() {
	return (
		<div className="flex min-h-screen items-center justify-center bg-neutral-50">
			<p className="text-sm text-neutral-500">Loading…</p>
		</div>
	);
}
