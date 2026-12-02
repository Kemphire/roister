import { useForm } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { emailSchema, nameSchema, passwordSchema } from "../lib/schemas";
import { getSignupFormOptions } from "../lib/signup-form";
import { AuthField } from "./AuthField";

export function SignupForm() {
	const navigate = useNavigate();
	const [serverError, setServerError] = useState<string | null>(null);

	const form = useForm(
		getSignupFormOptions({
			onSuccess: () => {
				void navigate({ to: "/dashboard" });
			},
			onError: setServerError,
		}),
	);

	return (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				e.stopPropagation();
				setServerError(null);
				void form.handleSubmit();
			}}
			className="space-y-4"
			noValidate
		>
			<form.Field name="name" validators={{ onBlur: nameSchema }}>
				{(field) => (
					<AuthField
						field={field}
						label="Name"
						type="text"
						placeholder="Ada Lovelace"
						autoComplete="name"
					/>
				)}
			</form.Field>
			<form.Field name="email" validators={{ onBlur: emailSchema }}>
				{(field) => (
					<AuthField
						field={field}
						label="Email"
						type="email"
						placeholder="you@example.com"
						autoComplete="email"
					/>
				)}
			</form.Field>
			<form.Field name="password" validators={{ onBlur: passwordSchema }}>
				{(field) => (
					<AuthField
						field={field}
						label="Password"
						type="password"
						placeholder="At least 8 characters"
						autoComplete="new-password"
					/>
				)}
			</form.Field>
			{serverError ? (
				<p role="alert" className="text-sm text-red-600">
					{serverError}
				</p>
			) : null}
			<form.Subscribe
				selector={(state) => [state.canSubmit, state.isSubmitting]}
			>
				{([canSubmit, isSubmitting]) => (
					<Button
						type="submit"
						disabled={!canSubmit || isSubmitting}
						className="w-full"
					>
						{isSubmitting ? "Creating account…" : "Create account"}
					</Button>
				)}
			</form.Subscribe>
		</form>
	);
}
