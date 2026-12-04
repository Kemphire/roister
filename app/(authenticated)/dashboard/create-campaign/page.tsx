"use client";

import { CheckCircleIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { useForm } from "@tanstack/react-form";
import { useRouter } from "next/navigation";
import { useState } from "react";
import * as v from "valibot";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getCreateCampaignFormOptions } from "@/features/campaign/lib/create-campaign-form";
import { cn } from "@/lib/utils";

const campaignNameSchema = v.pipe(
	v.string(),
	v.trim(),
	v.nonEmpty("Name is required"),
	v.minLength(2, "At least 2 characters"),
);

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

function Dropzone({
	id,
	accept,
	headline,
	hint,
	file,
	error,
	onChange,
}: {
	id: string;
	accept: string;
	headline: string;
	hint: string;
	file: File | null;
	error: string | null;
	onChange: (file: File | null) => void;
}) {
	return (
		<div>
			<div
				className={cn(
					"rounded-xl border border-dashed px-6 py-7 text-center transition-colors",
					"focus-within:border-primary/50 focus-within:ring-4 focus-within:ring-primary/10",
					file
						? "border-primary/40 bg-primary/[0.04]"
						: "border-neutral-300 bg-white/60 hover:border-primary/40 hover:bg-primary/[0.02]",
				)}
			>
				<div
					className={cn(
						"mx-auto mb-2 text-neutral-500 transition-colors",
						file && "text-primary",
					)}
				>
					{file ? (
						<CheckCircleIcon size={24} weight="fill" />
					) : (
						<UploadSimpleIcon size={24} />
					)}
				</div>
				<p className="text-sm text-neutral-700">
					Drag and drop {headline} here, or{" "}
					<label
						htmlFor={id}
						className="cursor-pointer font-medium text-primary underline underline-offset-2 hover:text-primary-hover"
					>
						choose file
					</label>
				</p>
				<p className="mt-1 text-sm text-neutral-500">{hint}</p>
				<Input
					id={id}
					type="file"
					accept={accept}
					className="hidden"
					onChange={(e) => onChange(e.target.files?.[0] ?? null)}
				/>
				{file ? (
					<span className="mt-3 inline-flex max-w-full items-center gap-1.5 rounded-full border border-primary/15 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
						<CheckCircleIcon size={14} weight="fill" className="shrink-0" />
						<span className="break-all text-left">{file.name}</span>
					</span>
				) : null}
			</div>
			{error ? (
				<p role="alert" className="mt-1.5 text-xs text-red-600">
					{error}
				</p>
			) : null}
		</div>
	);
}

export default function CreateCampaignPage() {
	const router = useRouter();
	const [serverError, setServerError] = useState<string | null>(null);

	const form = useForm(
		getCreateCampaignFormOptions({
			onSuccess: () => {
				router.push("/dashboard");
			},
			onError: setServerError,
		}),
	);

	return (
		<div className="mx-auto w-full max-w-3xl space-y-8 py-2">
			<h1 className="text-3xl font-bold tracking-tight text-neutral-900">
				Create Campaign
			</h1>
			<form
				onSubmit={(e) => {
					e.preventDefault();
					e.stopPropagation();
					setServerError(null);
					void form.handleSubmit();
				}}
				className="space-y-6"
				noValidate
			>
				<form.Field
					name="name"
					validators={{
						onChangeAsync: campaignNameSchema,
						onChangeAsyncDebounceMs: 500,
					}}
				>
					{(field) => {
						const error = getErrorMessage(field.state.meta.errors);
						return (
							<div>
								<Label htmlFor="campaign-name">Campaign Name</Label>
								<Input
									id="campaign-name"
									name={field.name}
									placeholder="e.g. Honeybadger – Tech Companies"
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
					}}
				</form.Field>
				<form.Field
					name="leadsFile"
					validators={{
						onChange: ({ value }: { value: File | null }) =>
							!value
								? "Leads CSV is required"
								: value.type !== "text/csv"
									? "Leads file must be a CSV"
									: undefined,
					}}
				>
					{(field) => (
						<div>
							<Label htmlFor="leads-csv">Upload Leads CSV</Label>
							<Dropzone
								id="leads-csv"
								accept=".csv"
								headline="your CSV"
								hint="CSV (up to ~30,000 rows)"
								file={(field.state.value as File | null) ?? null}
								error={getErrorMessage(field.state.meta.errors)}
								onChange={(file) => field.handleChange(file)}
							/>
						</div>
					)}
				</form.Field>
				<form.Field
					name="icpFile"
					validators={{
						onChange: ({ value }: { value: File | null }) =>
							!value
								? "ICP PDF is required"
								: value.type !== "application/pdf"
									? "ICP file must be a PDF"
									: undefined,
					}}
				>
					{(field) => (
						<div>
							<Label htmlFor="icp-pdf">Upload ICP (PDF)</Label>
							<Dropzone
								id="icp-pdf"
								accept=".pdf"
								headline="your ICP"
								hint="PDF (ICP / Targeting Definition)"
								file={(field.state.value as File | null) ?? null}
								error={getErrorMessage(field.state.meta.errors)}
								onChange={(file) => field.handleChange(file)}
							/>
						</div>
					)}
				</form.Field>
				<div className="space-y-5 pt-2">
					{serverError ? (
						<div
							role="alert"
							className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
						>
							{serverError}
						</div>
					) : null}
					<div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
						<Button
							type="button"
							variant="outline"
							className="w-full sm:w-auto"
							onClick={() => router.push("/dashboard")}
						>
							Cancel
						</Button>
						<form.Subscribe
							selector={(state) => [state.canSubmit, state.isSubmitting]}
						>
							{([canSubmit, isSubmitting]) => (
								<Button
									type="submit"
									disabled={!canSubmit || isSubmitting}
									className="w-full sm:w-auto"
								>
									{isSubmitting ? "Creating…" : "Create Campaign"}
								</Button>
							)}
						</form.Subscribe>
					</div>
				</div>
			</form>
		</div>
	);
}
