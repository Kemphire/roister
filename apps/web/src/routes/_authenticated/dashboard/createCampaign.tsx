import { UploadSimpleIcon } from "@phosphor-icons/react";
import { useForm } from "@tanstack/react-form";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import * as v from "valibot";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getCreateCampaignFormOptions } from "@/features/campaign/lib/create-campaign-form";

export const Route = createFileRoute(
	"/_authenticated/dashboard/createCampaign",
)({
	component: CreateCampaignPage,
});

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
			<div className="flex flex-col items-center gap-1 rounded-lg border border-dashed border-neutral-300 bg-neutral-50 px-4 py-6 text-center">
				<UploadSimpleIcon size={20} className="text-neutral-500" />
				<p className="text-sm text-neutral-600">
					Drag and drop {headline} here, or{" "}
					<label
						htmlFor={id}
						className="cursor-pointer font-medium text-primary hover:underline"
					>
						choose file
					</label>
				</p>
				<p className="text-xs text-neutral-500">{hint}</p>
				<Input
					id={id}
					type="file"
					accept={accept}
					className="hidden"
					onChange={(e) => onChange(e.target.files?.[0] ?? null)}
				/>
				{file ? (
					<p className="text-xs font-medium text-neutral-700">{file.name}</p>
				) : null}
			</div>
			{error ? (
				<p role="alert" className="mt-1 text-xs text-red-600">
					{error}
				</p>
			) : null}
		</div>
	);
}

function CreateCampaignPage() {
	const navigate = useNavigate();
	const [serverError, setServerError] = useState<string | null>(null);

	const form = useForm(
		getCreateCampaignFormOptions({
			onSuccess: () => {
				void navigate({ to: "/dashboard" });
			},
			onError: setServerError,
		}),
	);

	return (
		<Card className="mx-auto w-full max-w-xl">
			<CardHeader>
				<CardTitle>Create Campaign</CardTitle>
			</CardHeader>
			<CardContent>
				<form
					onSubmit={(e) => {
						e.preventDefault();
						e.stopPropagation();
						setServerError(null);
						void form.handleSubmit();
					}}
					className="space-y-5"
					noValidate
				>
					<form.Field name="name" validators={{ onBlur: campaignNameSchema }}>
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
							onBlur: ({ value }: { value: File | null }) =>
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
							onBlur: ({ value }: { value: File | null }) =>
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
					{serverError ? (
						<p role="alert" className="text-sm text-red-600">
							{serverError}
						</p>
					) : null}
					<div className="flex justify-end gap-2 pt-1">
						<Button
							type="button"
							variant="outline"
							onClick={() => void navigate({ to: "/dashboard" })}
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
								>
									{isSubmitting ? "Creating…" : "Create Campaign"}
								</Button>
							)}
						</form.Subscribe>
					</div>
				</form>
			</CardContent>
		</Card>
	);
}
