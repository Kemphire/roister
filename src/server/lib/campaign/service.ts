import { randomUUID } from "node:crypto";
import { db } from "@db";
import {
	type Campaign,
	campaignSteps,
	campaignStepsEnum,
} from "@db/schema/campaign";
import type { IcpDoc, LeadDoc } from "@db/schema/docs";
import { put } from "@vercel/blob";
import {
	countLeadFit as countLeadFitRepo,
	createIcpFile as createIcpFileRepo,
	createLeadCsvFile as createLeadCsvFileRepo,
	deleteCampaign as deleteCampaignRepo,
	getCampaignById as getCampaignByIdRepo,
	getCampaignSteps as getCampaignStepsRepo,
	getCampaigns as getCampaignsRepo,
	insertCampaign,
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
		};
	});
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
