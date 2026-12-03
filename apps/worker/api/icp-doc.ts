import { handleCallback } from "@vercel/queue";
import type { IcpDocJob } from "@roister/server/src/lib/queue/types.js";
import { NoExtractableTextError } from "../src/icp/convert.js";
import { handleIcpDoc } from "../src/icp-doc.js";

function retry(deliveryCount: number) {
	if (deliveryCount >= 3) return { acknowledge: true as const };
	return { afterSeconds: Math.min(300, 2 ** deliveryCount * 5) };
}

export const POST = handleCallback<IcpDocJob>(
	(message) => handleIcpDoc(message),
	{
		visibilityTimeoutSeconds: 600,
		retry: (error, metadata) => {
			// Retrying a PDF without a text layer will never succeed.
			if (error instanceof NoExtractableTextError) {
				return { acknowledge: true };
			}
			return retry(metadata.deliveryCount);
		},
	},
);
