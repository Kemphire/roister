import type { IcpDocMetadata } from "@roister/server/src/db/schema/docs.js";
import { logger } from "../logger.js";
import { markIcpDocFailed } from "./doc-state.js";
import { failIcpParseStep } from "./step-state.js";

export async function recordIcpDocFailure(input: {
	icpDocId: string;
	campaignId: string;
	metadata: IcpDocMetadata;
	error: unknown;
}): Promise<void> {
	const { icpDocId, campaignId, metadata, error } = input;
	const message = error instanceof Error ? error.message : String(error);

	try {
		await markIcpDocFailed({ id: icpDocId, metadata, message });
	} catch (updateError) {
		logger.error(
			{ icpDocId, err: updateError },
			"failed to mark icp doc as failed",
		);
	}

	try {
		await failIcpParseStep(campaignId, message);
	} catch (stepError) {
		logger.error(
			{ campaignId, err: stepError },
			"failed to mark icp parse step as failed",
		);
	}

	logger.error(
		{ icpDocId, campaignId, err: error },
		"icp doc processing failed",
	);
}
