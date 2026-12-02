import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { AuthLayout } from "@/features/auth/components/AuthLayout";
import { SignupForm } from "@/features/auth/components/SignupForm";
import { getSession } from "@/features/auth/lib/session";

export const Route = createFileRoute("/signup")({
	beforeLoad: async () => {
		const user = await getSession();
		if (user) {
			throw redirect({ to: "/dashboard" });
		}
	},
	component: SignupPage,
});

function SignupPage() {
	return (
		<AuthLayout
			title="Create an account"
			description="Sign up to get started with Roister"
			footer={
				<span>
					Have an account?{" "}
					<Link to="/login" className="font-medium text-neutral-900 underline">
						Log in
					</Link>
				</span>
			}
		>
			<SignupForm />
		</AuthLayout>
	);
}
