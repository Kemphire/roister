import { handleQueueCallback as handleCallback } from "@server/lib/queue/index";
import type { PostFitCheckJob } from "@server/lib/queue/types";
import { handlePostFitCheck } from "@worker/post-fit/handler";
import { retry } from "@worker/retry";

export const runtime = "nodejs";
export const maxDuration = 300;

export const POST = handleCallback<PostFitCheckJob>(
	(message) => handlePostFitCheck(message),
	{
		visibilityTimeoutSeconds: 300,
		retry: (_error, metadata) => retry(metadata.deliveryCount),
	},
);
