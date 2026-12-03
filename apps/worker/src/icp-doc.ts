import type { IcpDocJob } from "@roister/server/src/lib/queue/types.js";
import { markIcpDocParsed, markIcpDocProcessing } from "./icp/doc-state.js";
import { recordIcpDocFailure } from "./icp/failure.js";
import { convertAndStoreIcpMarkdown } from "./icp/markdown.js";
import {
	completeIcpParseStep,
	ensureIcpParseStep,
	startIcpParseStep,
} from "./icp/step-state.js";
import { logger } from "./logger.js";
import { getIcpDoc } from "./repo/docs.js";

export async function handleIcpDoc(job: IcpDocJob): Promise<void> {
	const doc = await getIcpDoc(job.icpDocId);
	if (!doc) throw new Error(`icp doc not found: ${job.icpDocId}`);

	const metadata = doc.metadata ?? {};
	const campaignId = job.campaignId || doc.campaignId;

	if (doc.status === "parsed") {
		const pageCount =
			typeof metadata.pageCount === "number" ? metadata.pageCount : 1;
		await ensureIcpParseStep(campaignId);
		await completeIcpParseStep(campaignId, pageCount);
		logger.info({ icpDocId: doc.id }, "icp doc already parsed");
		return;
	}

	const pdfUrl = job.pdfUrl || metadata.pdfUrl;
	const pdfKey = job.pdfKey || doc.pdfKey;

	if (!pdfUrl) {
		throw new Error(`icp doc ${doc.id} has no PDF URL to process`);
	}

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
