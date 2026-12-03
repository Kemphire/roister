import type { LeadsCsvJob } from "@roister/server/src/lib/queue/types.js";
import { handleCallback } from "@vercel/queue";
import { Hono } from "hono";
import { handleLeadsCsv } from "./leads-csv.js";

function retry(deliveryCount: number) {
	if (deliveryCount >= 3) return { acknowledge: true as const };
	return { afterSeconds: Math.min(300, 2 ** deliveryCount * 5) };
}

const consumer = handleCallback<LeadsCsvJob>(
	(message) => handleLeadsCsv(message),
	{
		visibilityTimeoutSeconds: 300,
		retry: (_error, metadata) => retry(metadata.deliveryCount),
	},
);

export const app = new Hono();

app.post("*", (c) => consumer(c.req.raw));
