import { syncFailedCampaigns } from "@server/lib/campaign/status";
import { verifyCronRequest } from "@server/lib/cron/auth";
import { logger } from "@server/logger";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
	if (!verifyCronRequest(request)) {
		return Response.json({ error: "unauthorized" }, { status: 401 });
	}

	try {
		const result = await syncFailedCampaigns();
		logger.info(result, "campaign failed sync");
		return Response.json(result);
	} catch (error) {
		logger.error({ err: error }, "campaign failed sync failed");
		return Response.json({ error: "sync failed" }, { status: 500 });
	}
}
