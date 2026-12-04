"use client";

import { Card } from "@/components/ui/card";

export default function CampaignLeadsPage() {
	return (
		<Card className="p-10 text-center">
			<p className="text-sm font-semibold text-neutral-900">No leads yet</p>
			<p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-neutral-500">
				Leads processed for this campaign will appear here.
			</p>
		</Card>
	);
}
