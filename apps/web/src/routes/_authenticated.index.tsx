import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/")({
	component: Home,
});

function Home() {
	const { user } = Route.useRouteContext();

	return (
		<div className="flex min-h-screen items-center justify-center bg-neutral-50 p-8">
			<div className="text-center">
				<h1 className="text-2xl font-semibold">Home</h1>
				<p className="mt-2 text-sm text-neutral-500">
					Welcome, {user.name} ({user.email})
				</p>
			</div>
		</div>
	);
}
