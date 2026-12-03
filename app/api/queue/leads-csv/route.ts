import type { LeadsCsvJob } from "@server/lib/queue/types";
import { handleCallback } from "@vercel/queue";
import { handleLeadsCsv } from "@worker/leads-csv";
import { retry } from "@worker/retry";

export const runtime = "nodejs";
export const maxDuration = 300;

export const POST = handleCallback<LeadsCsvJob>(
	(message) => handleLeadsCsv(message),
	{
		visibilityTimeoutSeconds: 300,
		retry: (_error, metadata) => retry(metadata.deliveryCount),
	},
);
