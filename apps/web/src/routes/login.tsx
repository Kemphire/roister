import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { AuthLayout } from "@/features/auth/components/AuthLayout";
import { LoginForm } from "@/features/auth/components/LoginForm";
import { getSession } from "@/features/auth/lib/session";

export const Route = createFileRoute("/login")({
	beforeLoad: async () => {
		const user = await getSession();
		if (user) {
			throw redirect({ to: "/dashboard" });
		}
	},
	component: LoginPage,
});

function LoginPage() {
	return (
		<AuthLayout
			title="Welcome back"
			description="Log in to continue to Roister"
			footer={
				<span>
					No account?{" "}
					<Link to="/signup" className="font-medium text-neutral-900 underline">
						Sign up
					</Link>
				</span>
			}
		>
			<LoginForm />
		</AuthLayout>
	);
}
