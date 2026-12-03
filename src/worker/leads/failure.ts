import type { LeadDocMetadata } from "@server/db/schema/docs";
import { logger } from "../logger";
import { markLeadDocFailed } from "./doc-state";
import { failImportStep } from "./step-state";

export async function recordLeadCsvFailure(input: {
	leadDocId: string;
	campaignId: string;
	metadata: LeadDocMetadata;
	error: unknown;
}): Promise<void> {
	const { leadDocId, campaignId, metadata, error } = input;
	const message = error instanceof Error ? error.message : String(error);

	try {
		await markLeadDocFailed({ id: leadDocId, metadata, message });
	} catch (updateError) {
		logger.error(
			{ leadDocId, err: updateError },
			"failed to mark lead doc as failed",
		);
	}

	try {
		await failImportStep(campaignId, message);
	} catch (stepError) {
		logger.error(
			{ campaignId, err: stepError },
			"failed to mark import step as failed",
		);
	}

	logger.error(
		{ leadDocId, campaignId, err: error },
		"lead csv processing failed",
	);
}
