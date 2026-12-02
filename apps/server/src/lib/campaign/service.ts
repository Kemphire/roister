import { put } from "@vercel/blob";
import { db } from "../../db/index.js";
import type { Campaign } from "../../db/schema/campaign.js";
import {
	createIcpFile as createIcpFileRepo,
	createLeadCsvFile as createLeadCsvFileRepo,
	deleteCampaign as deleteCampaignRepo,
	getCampaignById as getCampaignByIdRepo,
	getCampaigns as getCampaignsRepo,
	insertCampaign,
	updateCampaign,
} from "./repo.js";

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

type CampaignCreateInput = {
	name: string;
	userId: string;
	status: "pending" | "processing";
	metadata: any | null;
	leadsFile: File;
	icpFile: File;
};

export async function createCampaign(
	input: CampaignCreateInput,
): Promise<Campaign> {
	const campaign = await db.transaction(async (tx) => {
		const campaign = await insertCampaign(tx, input);
		return campaign;
	});
	await Promise.all([
		uploadLeadCsv(campaign.id, input.leadsFile),
		uploadIcpDoc(campaign.id, input.icpFile),
	]);
	return campaign;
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

export async function uploadLeadCsv(campaignId: string, file: File) {
	const fileName = file.name;
	const mimeType = file.type;
	const fileSize = file.size;

	const blob = await put(`campaigns/${campaignId}/leadcsv/${fileName}`, file, {
		access: "public",
		contentType: mimeType,
		addRandomSuffix: false,
	});

	const leadDoc = await db.transaction(async (tx) => {
		return await createLeadCsvFileRepo(tx, {
			campaignId,
			fileName,
			mimeType,
			fileSize,
			fileKey: blob.pathname,
			metadata: { fileUrl: blob.url },
		});
	});

	return leadDoc;
}

export async function uploadIcpDoc(campaignId: string, file: File) {
	const fileName = file.name;
	const mimeType = file.type;
	const fileSize = file.size;

	const blob = await put(`campaigns/${campaignId}/icps/${fileName}`, file, {
		access: "public",
		contentType: mimeType,
		addRandomSuffix: false,
	});

	const icpDoc = await db.transaction(async (tx) => {
		return await createIcpFileRepo(tx, {
			campaignId,
			fileName,
			mimeType,
			fileSize,
			pdfKey: blob.pathname,
			metadata: { pdfUrl: blob.url },
		});
	});

	return icpDoc;
}
