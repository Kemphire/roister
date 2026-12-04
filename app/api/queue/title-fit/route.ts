import { handleQueueCallback as handleCallback } from "@server/lib/queue/index";
import type { TitleFitJob } from "@server/lib/queue/types";
import { retry } from "@worker/retry";
import { handleTitleFit } from "@worker/title-fit/handler";

export const runtime = "nodejs";
export const maxDuration = 300;

export const POST = handleCallback<TitleFitJob>(
	(message) => handleTitleFit(message),
	{
		visibilityTimeoutSeconds: 300,
		retry: (_error, metadata) => retry(metadata.deliveryCount),
	},
);
