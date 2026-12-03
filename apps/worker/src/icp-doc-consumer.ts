import type { IcpDocJob } from "@roister/server/src/lib/queue/types.js";
import { handleCallback } from "@vercel/queue";
import { Hono } from "hono";
import { NoExtractableTextError } from "./icp/convert.js";
import { handleIcpDoc } from "./icp-doc.js";

function retry(deliveryCount: number) {
	if (deliveryCount >= 3) return { acknowledge: true as const };
	return { afterSeconds: Math.min(300, 2 ** deliveryCount * 5) };
}

const consumer = handleCallback<IcpDocJob>((message) => handleIcpDoc(message), {
	visibilityTimeoutSeconds: 600,
	retry: (error, _metadata) => {
		// Retrying a PDF without a text layer will never succeed.
		if (error instanceof NoExtractableTextError) {
			return { acknowledge: true };
		}
		return retry(_metadata.deliveryCount);
	},
});

export const app = new Hono();

app.post("*", (c) => consumer(c.req.raw));
