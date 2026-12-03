import type { LeadsCsvJob } from "@roister/server/src/lib/queue/types.js";
import {
	markLeadDocHeaderInvalid,
	markLeadDocParsed,
	markLeadDocProcessing,
} from "./leads/doc-state.js";
import { recordLeadCsvFailure } from "./leads/failure.js";
import { inspectLeadCsvHeader } from "./leads/inspect.js";
import { promoteLeadCsv } from "./leads/promote.js";
import {
	completeImportStep,
	ensureImportStep,
	failImportStep,
	startImportStep,
} from "./leads/step-state.js";
import { logger } from "./logger.js";
import { getLeadDoc } from "./repo/docs.js";

export async function handleLeadsCsv(job: LeadsCsvJob): Promise<void> {
	const doc = await getLeadDoc(job.leadDocId);
	if (!doc) throw new Error(`lead doc not found: ${job.leadDocId}`);

	const metadata = doc.metadata ?? {};
	const campaignId = job.campaignId || doc.campaignId;

	if (doc.status === "parsed") {
		await ensureImportStep(campaignId);
		await completeImportStep(campaignId);
		logger.info({ leadDocId: doc.id }, "lead doc already parsed");
		return;
	}

	await ensureImportStep(campaignId);
	await startImportStep(campaignId);
	await markLeadDocProcessing(doc.id);

	try {
		const fileUrl = job.fileUrl || metadata.fileUrl;

		if (!fileUrl) {
			throw new Error(`lead doc ${doc.id} has no file URL to process`);
		}

		const result = await inspectLeadCsvHeader(fileUrl);

		if (!result.ok) {
			const message = `CSV is missing required columns: ${result.missing.join(", ")}`;

			await markLeadDocHeaderInvalid({
				id: doc.id,
				metadata,
				missing: result.missing,
				detected: result.detected,
			});

			await failImportStep(campaignId, message);

			logger.warn(
				{
					leadDocId: doc.id,
					campaignId,
					missing: result.missing,
				},
				"lead csv header invalid",
			);
			return;
		}

		const source = job.fileKey || doc.fileKey;
		if (!source) {
			throw new Error(`lead doc ${doc.id} has no file key to promote`);
		}

		const final = await promoteLeadCsv({
			campaignId,
			leadDocId: doc.id,
			sourceKey: source,
		});

		await markLeadDocParsed({
			id: doc.id,
			metadata,
			fileKey: final.pathname,
			fileUrl: final.url,
			detected: result.detected,
		});

		await completeImportStep(campaignId);

		logger.info(
			{
				leadDocId: doc.id,
				campaignId,
				fileKey: final.pathname,
			},
			"lead csv parsed",
		);
	} catch (error) {
		await recordLeadCsvFailure({
			leadDocId: doc.id,
			campaignId,
			metadata,
			error,
		});

		throw error;
	}
}
