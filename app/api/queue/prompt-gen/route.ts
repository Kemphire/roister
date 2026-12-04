import { handleQueueCallback as handleCallback } from "@server/lib/queue/index";
import type { PromptGenJob } from "@server/lib/queue/types";
import {
	handlePromptGen,
	MissingIcpMarkdownError,
} from "@worker/prompt-gen/handler";
import { retry } from "@worker/retry";

export const runtime = "nodejs";
export const maxDuration = 300;

export const POST = handleCallback<PromptGenJob>(
	(message) => handlePromptGen(message),
	{
		visibilityTimeoutSeconds: 600,
		retry: (error, metadata) => {
			// A missing markdown url will never succeed on retry; the ICP must be
			// re-parsed for prompt generation to run again.
			if (error instanceof MissingIcpMarkdownError) {
				return { acknowledge: true };
			}
			return retry(metadata.deliveryCount);
		},
	},
);
