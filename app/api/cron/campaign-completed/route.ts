import { syncCompletedCampaigns } from "@server/lib/campaign/status";
import { verifyCronRequest } from "@server/lib/cron/auth";
import { logger } from "@server/logger";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
	if (!verifyCronRequest(request)) {
		return Response.json({ error: "unauthorized" }, { status: 401 });
	}

	try {
		const result = await syncCompletedCampaigns();
		logger.info(result, "campaign completed sync");
		return Response.json(result);
	} catch (error) {
		logger.error({ err: error }, "campaign completed sync failed");
		return Response.json({ error: "sync failed" }, { status: 500 });
	}
}
