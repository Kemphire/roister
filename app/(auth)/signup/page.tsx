"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AuthLayout } from "@/features/auth/components/AuthLayout";
import { SignupForm } from "@/features/auth/components/SignupForm";
import { getSession } from "@/features/auth/lib/session";

export default function SignupPage() {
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
			title="Create an account"
			description="Sign up to get started with Roister"
			footer={
				<span>
					Have an account?{" "}
					<Link
						href="/login"
						className="font-medium text-primary underline-offset-4 hover:underline"
					>
						Log in
					</Link>
				</span>
			}
		>
			<SignupForm />
		</AuthLayout>
	);
}
