import type { CompanyFitJob } from "@server/lib/queue/types";
import { handleCallback } from "@vercel/queue";
import { handleCompanyFit } from "@worker/company-fit/handler";
import { retry } from "@worker/retry";

export const runtime = "nodejs";
export const maxDuration = 300;

export const POST = handleCallback<CompanyFitJob>(
	(message) => handleCompanyFit(message),
	{
		visibilityTimeoutSeconds: 300,
		retry: (_error, metadata) => retry(metadata.deliveryCount),
	},
);
