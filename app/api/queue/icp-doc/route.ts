import { publishPromptGen } from "@server/lib/queue/index";
import type { IcpDocJob } from "@server/lib/queue/types";
import { handleCallback } from "@vercel/queue";
import { NoExtractableTextError } from "@worker/icp/convert";
import { handleIcpDoc } from "@worker/icp-doc";
import { retry } from "@worker/retry";

export const runtime = "nodejs";
export const maxDuration = 300;

export const POST = handleCallback<IcpDocJob>(
	async (message) => {
		const { campaignId, icpDocId } = await handleIcpDoc(message);

		// icp_parse done → generate company-fit and title-fit prompts.
		await publishPromptGen({ campaignId, icpDocId });
	},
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
