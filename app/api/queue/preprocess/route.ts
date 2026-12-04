import { handleQueueCallback as handleCallback } from "@server/lib/queue/index";
import type { PreprocessJob } from "@server/lib/queue/types";
import { handlePreprocess } from "@worker/preprocess/handler";
import { retry } from "@worker/retry";

export const runtime = "nodejs";
export const maxDuration = 300;

export const POST = handleCallback<PreprocessJob>(
	(message) => handlePreprocess(message),
	{
		visibilityTimeoutSeconds: 300,
		retry: (_error, metadata) => retry(metadata.deliveryCount),
	},
);
