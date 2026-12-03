import { handleCallback } from "@vercel/queue";
import type { LeadsCsvJob } from "@roister/server/src/lib/queue/types.js";
import { handleLeadsCsv } from "../src/leads-csv.js";

function retry(deliveryCount: number) {
	if (deliveryCount >= 3) return { acknowledge: true as const };
	return { afterSeconds: Math.min(300, 2 ** deliveryCount * 5) };
}

export const POST = handleCallback<LeadsCsvJob>(
	(message) => handleLeadsCsv(message),
	{
		visibilityTimeoutSeconds: 300,
		retry: (_error, metadata) => retry(metadata.deliveryCount),
	},
);
