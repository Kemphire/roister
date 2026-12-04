"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AuthLayout } from "@/features/auth/components/AuthLayout";
import { LoginForm } from "@/features/auth/components/LoginForm";
import { getSession } from "@/features/auth/lib/session";

export default function LoginPage() {
	const router = useRouter();

	useEffect(() => {
		void getSession().then((user) => {
			if (user) {
				router.replace("/dashboard");
			}
		});
	}, [router]);

	return (
		<AuthLayout
			title="Welcome back"
			description="Log in to continue to Roister"
			footer={
				<span>
					No account?{" "}
					<Link
						href="/signup"
						className="font-medium text-primary underline-offset-4 hover:underline"
					>
						Sign up
					</Link>
				</span>
			}
		>
			<LoginForm />
		</AuthLayout>
	);
}
