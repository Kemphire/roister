import type { IcpDocJob } from "@server/lib/queue/types";
import { markIcpDocParsed, markIcpDocProcessing } from "./icp/doc-state";
import { recordIcpDocFailure } from "./icp/failure";
import { convertAndStoreIcpMarkdown } from "./icp/markdown";
import {
	completeIcpParseStep,
	ensureIcpParseStep,
	startIcpParseStep,
} from "./icp/step-state";
import { logger } from "./logger";
import { markCampaignProcessing } from "./repo/campaigns";
import { getIcpDoc } from "./repo/docs";

export type IcpDocOutcome = {
	campaignId: string;
	icpDocId: string;
};

export async function handleIcpDoc(job: IcpDocJob): Promise<IcpDocOutcome> {
	const doc = await getIcpDoc(job.icpDocId);
	if (!doc) throw new Error(`icp doc not found: ${job.icpDocId}`);

	const metadata = doc.metadata ?? {};
	const campaignId = job.campaignId;

	// This is the first step of the ICP branch: mark the campaign as processing
	// before the flow starts (no-op unless it is still pending).
	await markCampaignProcessing(campaignId);

	if (doc.status === "parsed") {
		const pageCount =
			typeof metadata.pageCount === "number" ? metadata.pageCount : 1;
		await ensureIcpParseStep(campaignId);
		await completeIcpParseStep(campaignId, pageCount);
		logger.info({ icpDocId: doc.id }, "icp doc already parsed");
		return { campaignId, icpDocId: doc.id };
	}

	const pdfUrl = job.pdfUrl;
	const pdfKey = job.pdfKey;

	await ensureIcpParseStep(campaignId);
	await startIcpParseStep(campaignId);
	await markIcpDocProcessing(doc.id);

	try {
		const { pageCount, charCount, blob } = await convertAndStoreIcpMarkdown({
			campaignId,
			icpDocId: doc.id,
			pdfUrl,
		});

		await markIcpDocParsed({
			id: doc.id,
			metadata,
			pdfKey,
			mdKey: blob.pathname,
			pdfUrl,
			mdUrl: blob.url,
			pageCount,
			charCount,
		});

		await completeIcpParseStep(campaignId, pageCount);

		logger.info(
			{
				icpDocId: doc.id,
				campaignId,
				pageCount,
				charCount,
			},
			"icp doc parsed",
		);

		return { campaignId, icpDocId: doc.id };
	} catch (error) {
		await recordIcpDocFailure({
			icpDocId: doc.id,
			campaignId,
			metadata,
			error,
		});

		throw error;
	}
}
