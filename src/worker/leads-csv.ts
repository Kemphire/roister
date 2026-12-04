import type { LeadsCsvJob } from "@server/lib/queue/types";
import {
	markLeadDocHeaderInvalid,
	markLeadDocParsed,
	markLeadDocProcessing,
} from "./leads/doc-state";
import { recordLeadCsvFailure } from "./leads/failure";
import { inspectLeadCsvHeader } from "./leads/inspect";
import { type PromotedLeadCsv, promoteLeadCsv } from "./leads/promote";
import {
	getExistingImportCounts,
	importLeadRows,
	type RowCounts,
} from "./leads/rows";
import {
	completeImportStep,
	ensureImportStep,
	failImportStep,
	startImportStep,
} from "./leads/step-state";
import { logger } from "./logger";
import { fanoutPreprocessing } from "./preprocess/fanout";
import { markCampaignProcessing } from "./repo/campaigns";
import { getLeadDoc } from "./repo/docs";

export async function handleLeadsCsv(job: LeadsCsvJob): Promise<void> {
	const doc = await getLeadDoc(job.leadDocId);
	if (!doc) throw new Error(`lead doc not found: ${job.leadDocId}`);

	const metadata = doc.metadata ?? {};
	const campaignId = job.campaignId || doc.campaignId;

	// This is the first step of the import branch: mark the campaign as
	// processing before the flow starts (no-op unless it is still pending).
	await markCampaignProcessing(campaignId);

	if (doc.status === "parsed") {
		await ensureImportStep(campaignId);
		const rowCounts =
			doc.metadata?.rowCounts ?? (await getExistingImportCounts(campaignId));
		if (rowCounts) {
			await completeImportStep(campaignId, {
				total: rowCounts.total,
				processed: rowCounts.total,
				passed: rowCounts.passed,
				dropped: rowCounts.dropped,
			});
		} else {
			await completeImportStep(campaignId);
		}
		await fanoutPreprocessing(campaignId, rowCounts?.passed ?? 0);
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

		// Crash-recovery guard: a previous attempt may have committed the import
		// transaction but crashed before marking the doc/step complete. In that
		// case skip re-importing and reuse the counts derived from the DB.
		const existingCounts = await getExistingImportCounts(campaignId);

		const source = job.fileKey || doc.fileKey;
		if (!source) {
			throw new Error(`lead doc ${doc.id} has no file key to promote`);
		}

		let counts: RowCounts;
		let droppedReasons: Record<string, number> | undefined;
		let final: PromotedLeadCsv;

		if (existingCounts) {
			counts = existingCounts;
			logger.info(
				{ leadDocId: doc.id, campaignId },
				"leads already imported, skipping re-import",
			);
			final = await promoteLeadCsv({
				campaignId,
				leadDocId: doc.id,
				sourceKey: source,
			});
		} else {
			// Promote (blob rename) runs concurrently with the row inserts:
			// importLeadRows kicks it off once classification is done and
			// awaits it after the insert transaction commits.
			const imported = await importLeadRows({
				campaignId,
				fileUrl,
				startPromote: () =>
					promoteLeadCsv({ campaignId, leadDocId: doc.id, sourceKey: source }),
			});
			counts = imported.counts;
			droppedReasons = imported.droppedReasons;
			// biome-ignore lint/style/noNonNullAssertion: startPromote was passed, so importLeadRows always resolves promoted
			final = imported.promoted!;
		}

		await markLeadDocParsed({
			id: doc.id,
			metadata,
			fileKey: final.pathname,
			fileUrl: final.url,
			detected: result.detected,
			rowCounts: counts,
		});

		await completeImportStep(
			campaignId,
			{
				total: counts.total,
				processed: counts.total,
				passed: counts.passed,
				dropped: counts.dropped,
			},
			droppedReasons,
		);

		await fanoutPreprocessing(campaignId, counts.passed);

		logger.info(
			{
				leadDocId: doc.id,
				campaignId,
				fileKey: final.pathname,
				counts,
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
