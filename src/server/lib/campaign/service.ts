import { randomUUID } from "node:crypto";
import { db } from "@db";
import {
	type Campaign,
	type CampaignStep,
	type CampaignStepKey,
	campaignSteps,
	campaignStepsEnum,
} from "@db/schema/campaign";
import type { IcpDoc, LeadDoc } from "@db/schema/docs";
import { put } from "@vercel/blob";
import { ConflictError } from "../../error";
import type { CampaignLeadFilters } from "./repo";
import {
	countLeadFit as countLeadFitRepo,
	createIcpFile as createIcpFileRepo,
	createLeadCsvFile as createLeadCsvFileRepo,
	deleteCampaign as deleteCampaignRepo,
	getActivePrompts as getActivePromptsRepo,
	getCampaignById as getCampaignByIdRepo,
	getCampaignSteps as getCampaignStepsRepo,
	getCampaigns as getCampaignsRepo,
	getExportLeads as getExportLeadsRepo,
	getLatestIcpDoc as getLatestIcpDocRepo,
	getLatestLeadDoc as getLatestLeadDocRepo,
	getOverviewCounts as getOverviewCountsRepo,
	insertCampaign,
	listCampaignLeads as listCampaignLeadsRepo,
	updateCampaign,
} from "./repo";

export async function getCampaigns(
	userId: string,
	page: number,
	limit: number,
) {
	const campaigns: Campaign[] = await db.transaction(async (tx) => {
		return await getCampaignsRepo(tx, userId, page, limit);
	});

	return { campaigns, total: campaigns.length, limit: limit, page: page };
}

export async function getCampaignById(userId: string, id: string) {
	const campaign = await db.transaction(async (tx) => {
		return await getCampaignByIdRepo(tx, userId, id);
	});

	return campaign;
}

export async function getCampaignDetail(userId: string, id: string) {
	return await db.transaction(async (tx) => {
		const campaign = await getCampaignByIdRepo(tx, userId, id);
		const [steps, fitCounts] = await Promise.all([
			getCampaignStepsRepo(tx, campaign.id),
			countLeadFitRepo(tx, campaign.id),
		]);

		// Return steps in pipeline order; the table has no ordinal column.
		const stepOrder = new Map(
			campaignStepsEnum.enumValues.map((stepKey, index) => [stepKey, index]),
		);
		const sortedSteps = steps.sort(
			(a, b) =>
				(stepOrder.get(a.stepKey) ?? 0) - (stepOrder.get(b.stepKey) ?? 0),
		);

		const importStep = sortedSteps.find((step) => step.stepKey === "import");
		const preprocessingStep = sortedSteps.find(
			(step) => step.stepKey === "preprocessing",
		);

		return {
			campaign,
			steps: sortedSteps,
			stats: {
				// Import step counters: total CSV rows processed and rows inserted as leads.
				totalLeadsProcessed: importStep?.total ?? 0,
				totalImported: importStep?.passed ?? 0,
				// Leads accepted by preprocessing (after the clean/prune).
				leftAfterPruning: preprocessingStep?.passed ?? 0,
				companyFitTrue: fitCounts.companyFitTrue,
				titleFitTrue: fitCounts.titleFitTrue,
			},
			progress: computeProgress(sortedSteps),
		};
	});
}

/**
 * Both active prompts of a campaign. Fields are null while prompt_gen hasn't
 * produced that prompt yet, so the UI can render an empty state instead of
 * failing.
 */
export async function getCampaignPrompts(userId: string, id: string) {
	return await db.transaction(async (tx) => {
		const campaign = await getCampaignByIdRepo(tx, userId, id);
		const prompts = await getActivePromptsRepo(tx, campaign.id);

		return {
			companyFitPrompt:
				prompts.find((prompt) => prompt.kind === "company_fit")?.content ??
				null,
			titleFitPrompt:
				prompts.find((prompt) => prompt.kind === "title_fit")?.content ?? null,
		};
	});
}

/**
 * The campaign's uploaded files (latest of each kind) with their blob URLs.
 * Docs without a URL are skipped so the UI can fall back to an empty state.
 */
export async function getCampaignFiles(userId: string, id: string) {
	return await db.transaction(async (tx) => {
		const campaign = await getCampaignByIdRepo(tx, userId, id);
		const [icpDoc, leadDoc] = await Promise.all([
			getLatestIcpDocRepo(tx, campaign.id),
			getLatestLeadDocRepo(tx, campaign.id),
		]);

		const files: {
			kind: "icp" | "leads";
			fileName: string;
			fileUrl: string;
		}[] = [];
		if (icpDoc?.metadata?.pdfUrl) {
			files.push({
				kind: "icp" as const,
				fileName: icpDoc.fileName,
				fileUrl: icpDoc.metadata.pdfUrl,
			});
		}
		if (leadDoc?.metadata?.fileUrl) {
			files.push({
				kind: "leads" as const,
				fileName: leadDoc.fileName,
				fileUrl: leadDoc.metadata.fileUrl,
			});
		}

		return { files };
	});
}

/**
 * One page of a campaign's leads for the Leads tab. Non-pruned leads only by
 * default; status "pruned"/"all" opts into pruned rows. Fit filters are
 * tri-state so unevaluated leads stay visible.
 */
export async function getCampaignLeads(
	userId: string,
	id: string,
	filters: CampaignLeadFilters,
	page: number,
	limit: number,
) {
	return await db.transaction(async (tx) => {
		const campaign = await getCampaignByIdRepo(tx, userId, id);
		return await listCampaignLeadsRepo(tx, campaign.id, filters, page, limit);
	});
}

/**
 * The whole campaign's matching leads as a CSV download, using the same
 * tri-state filters as the leads list. Only UI-visible columns are exported.
 */
export async function exportCampaignLeads(
	userId: string,
	id: string,
	filters: CampaignLeadFilters,
): Promise<{ csv: string; fileName: string }> {
	return await db.transaction(async (tx) => {
		const campaign = await getCampaignByIdRepo(tx, userId, id);
		const rows = await getExportLeadsRepo(tx, campaign.id, filters);

		const csv = [
			csvRow(["Email", "First Name", "Company", "Company Fit", "Title Fit"]),
			...rows.map((row) =>
				csvRow([
					row.email,
					row.firstName,
					row.organization ?? "",
					fitLabel(row.companyFit),
					fitLabel(row.titleFit),
				]),
			),
		].join("\n");

		return { csv, fileName: leadsExportFileName(campaign.name) };
	});
}

/** Fit booleans as the UI labels; null means the step hasn't reached the lead. */
function fitLabel(fit: boolean | null): string {
	if (fit === null) return "";
	return fit ? "Fit" : "No Fit";
}

/**
 * Quote a field only when it contains a comma, quote, or newline; inner
 * quotes are doubled per RFC 4180.
 */
function csvField(value: string): string {
	if (!/[",\n\r]/.test(value)) return value;
	return `"${value.replaceAll('"', '""')}"`;
}

function csvRow(fields: string[]): string {
	return fields.map(csvField).join(",");
}

/** Campaign name → [a-z0-9-_] slug for the download filename. */
function leadsExportFileName(campaignName: string): string {
	const slug = campaignName
		.toLowerCase()
		.replaceAll(/[^a-z0-9-_]+/g, "-")
		.replace(/^-+|-+$/g, "");
	return `${slug || "campaign"}-leads.csv`;
}

/**
 * Funnel overview for a finished campaign. Read-only funnel counters; any
 * non-completed campaign is rejected since the numbers are only meaningful
 * once every step has settled.
 */
export async function getCampaignOverview(userId: string, id: string) {
	return await db.transaction(async (tx) => {
		const campaign = await getCampaignByIdRepo(tx, userId, id);
		if (campaign.status !== "completed") {
			throw new ConflictError(
				`campaign is ${campaign.status}; overview is only available for completed campaigns`,
			);
		}

		const overview = await getOverviewCountsRepo(tx, campaign.id);

		return {
			campaign: {
				id: campaign.id,
				name: campaign.name,
				status: campaign.status,
			},
			overview,
		};
	});
}

// The five UI progress stages, 20% each. icp_parse and prompt_gen are parallel
// prerequisites of company_fit, not stages — they don't move the bar.
const PROGRESS_STAGES: ReadonlySet<CampaignStepKey> = new Set([
	"import",
	"preprocessing",
	"company_fit",
	"title_fit",
	"post_fit_check",
]);
const STAGE_SLICE = 100 / PROGRESS_STAGES.size; // 20

/**
 * Completed steps bank their full slice regardless of the counters; the
 * running step fills its own slice from the live processed/total counters
 * (kept fresh per batch by the workers). pending/failed steps contribute 0.
 */
function computeProgress(steps: CampaignStep[]): number {
	let progress = 0;
	for (const step of steps) {
		if (!PROGRESS_STAGES.has(step.stepKey)) continue;
		if (step.status === "completed") {
			progress += STAGE_SLICE;
		} else if (step.status === "processing" && step.total > 0) {
			progress += STAGE_SLICE * Math.min(step.processed / step.total, 1);
		}
	}
	return Math.round(progress);
}

type CampaignCreateInput = {
	name: string;
	userId: string;
	status: "pending" | "processing";
	metadata: unknown | null;
};

export async function createCampaign(
	input: CampaignCreateInput,
): Promise<Campaign> {
	return await db.transaction(async (tx) => {
		const campaign = await insertCampaign(tx, {
			name: input.name,
			userId: input.userId,
			status: input.status,
			metadata: input.metadata,
		});

		await tx
			.insert(campaignSteps)
			.values(
				campaignStepsEnum.enumValues.map((stepKey) => ({
					campaignId: campaign.id,
					stepKey,
				})),
			)
			.onConflictDoNothing();

		return campaign;
	});
}

export async function patchCampaign(
	userId: string,
	id: string,
	newStatus: "paused" | "pending",
) {
	const campaign = await db.transaction(async (tx) => {
		// Pausing is only meaningful while the campaign is still moving through
		// the pipeline; completed/failed/paused campaigns cannot be paused.
		const existing = await getCampaignByIdRepo(tx, userId, id);
		if (
			newStatus === "paused" &&
			existing.status !== "processing" &&
			existing.status !== "pending"
		) {
			throw new ConflictError(
				`campaign is ${existing.status} and cannot be paused`,
			);
		}

		return await updateCampaign(tx, userId, id, newStatus);
	});
	return campaign;
}

export async function deleteCampaign(userId: string, id: string) {
	const campaign = await db.transaction(async (tx) => {
		return await deleteCampaignRepo(tx, userId, id);
	});
	return campaign;
}

export async function uploadLeadCsv(
	campaignId: string,
	file: File,
): Promise<LeadDoc> {
	const fileName = file.name;
	const mimeType = file.type;
	const fileSize = file.size;

	const stagingKey = `campaigns/${campaignId}/leadcsv/staging/${randomUUID()}.csv`;
	const blob = await put(stagingKey, file, {
		access: "public",
		contentType: mimeType,
		addRandomSuffix: false,
	});

	return await db.transaction(async (tx) => {
		return await createLeadCsvFileRepo(tx, {
			campaignId,
			fileName,
			mimeType,
			fileSize,
			fileKey: blob.pathname,
			status: "pending",
			metadata: {
				fileUrl: blob.url,
			},
		});
	});
}

export async function uploadIcpDoc(
	campaignId: string,
	file: File,
): Promise<IcpDoc> {
	const fileName = file.name;
	const mimeType = file.type;
	const fileSize = file.size;

	const blob = await put(
		`campaigns/${campaignId}/icps/${randomUUID()}.pdf`,
		file,
		{
			access: "public",
			contentType: mimeType,
			addRandomSuffix: false,
			allowOverwrite: true,
		},
	);

	return await db.transaction(async (tx) => {
		return await createIcpFileRepo(tx, {
			campaignId,
			fileName,
			mimeType,
			fileSize,
			status: "pending",
			pdfKey: blob.pathname,
			metadata: { pdfUrl: blob.url },
		});
	});
}

export async function uploadCampaignFiles(
	campaignId: string,
	files: { leadsFile: File; icpFile: File },
): Promise<{ leadDoc: LeadDoc; icpDoc: IcpDoc }> {
	const [leadDoc, icpDoc] = await Promise.all([
		uploadLeadCsv(campaignId, files.leadsFile),
		uploadIcpDoc(campaignId, files.icpFile),
	]);

	return { leadDoc, icpDoc };
}
