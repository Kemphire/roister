import type { IcpDocMetadata } from "@server/db/schema/docs";
import { logger } from "../logger";
import { markIcpDocFailed } from "./doc-state";
import { failIcpParseStep } from "./step-state";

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
