"use client";

import { Card } from "@/components/ui/card";

export default function CampaignFilesPage() {
	return (
		<Card className="p-10 text-center">
			<p className="text-sm font-semibold text-neutral-900">No files yet</p>
			<p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-neutral-500">
				The leads CSV and ICP document uploaded for this campaign will appear
				here.
			</p>
		</Card>
	);
}
