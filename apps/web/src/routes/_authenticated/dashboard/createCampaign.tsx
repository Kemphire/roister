import { UploadSimpleIcon } from "@phosphor-icons/react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute(
	"/_authenticated/dashboard/createCampaign",
)({
	component: CreateCampaignPage,
});

function Dropzone({
	id,
	accept,
	headline,
	hint,
}: {
	id: string;
	accept: string;
	headline: string;
	hint: string;
}) {
	return (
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
			<Input id={id} type="file" accept={accept} className="hidden" />
		</div>
	);
}

function CreateCampaignPage() {
	const navigate = useNavigate();

	return (
		<Card className="mx-auto w-full max-w-xl">
			<CardHeader>
				<CardTitle>Create Campaign</CardTitle>
			</CardHeader>
			<CardContent>
				<form onSubmit={(e) => e.preventDefault()} className="space-y-5">
					<div>
						<Label htmlFor="campaign-name">Campaign Name</Label>
						<Input
							id="campaign-name"
							placeholder="e.g. Honeybadger – Tech Companies"
						/>
					</div>
					<div>
						<Label htmlFor="leads-csv">Upload Leads CSV</Label>
						<Dropzone
							id="leads-csv"
							accept=".csv"
							headline="your CSV"
							hint="CSV (up to ~30,000 rows)"
						/>
					</div>
					<div>
						<Label htmlFor="icp-pdf">Upload ICP (PDF)</Label>
						<Dropzone
							id="icp-pdf"
							accept=".pdf"
							headline="your ICP"
							hint="PDF (ICP / Targeting Definition)"
						/>
					</div>
					<div className="flex justify-end gap-2 pt-1">
						<Button
							type="button"
							variant="outline"
							onClick={() => void navigate({ to: "/dashboard" })}
						>
							Cancel
						</Button>
						<Button type="submit">Create Campaign</Button>
					</div>
				</form>
			</CardContent>
		</Card>
	);
}
