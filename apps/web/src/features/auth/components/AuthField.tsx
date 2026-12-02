import type { AnyFieldApi } from "@tanstack/react-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type AuthFieldProps = {
	field: AnyFieldApi;
	label: string;
	type?: string;
	placeholder?: string;
	autoComplete?: string;
};

function getErrorMessage(errors: unknown): string | null {
	if (!Array.isArray(errors) || errors.length === 0) return null;
	const first = errors[0];
	if (typeof first === "string") return first;
	if (typeof first === "object" && first !== null && "message" in first) {
		const message = (first as { message?: unknown }).message;
		return typeof message === "string" ? message : null;
	}
	return null;
}

export function AuthField({
	field,
	label,
	type = "text",
	placeholder,
	autoComplete,
}: AuthFieldProps) {
	const error = getErrorMessage(field.state.meta.errors);
	const inputId = field.name;

	return (
		<div>
			<Label htmlFor={inputId}>{label}</Label>
			<Input
				id={inputId}
				name={field.name}
				type={type}
				placeholder={placeholder}
				autoComplete={autoComplete}
				value={(field.state.value as string) ?? ""}
				onChange={(e) => field.handleChange(e.target.value)}
				onBlur={field.handleBlur}
			/>
			{error ? (
				<p role="alert" className="mt-1 text-xs text-red-600">
					{error}
				</p>
			) : null}
		</div>
	);
}
