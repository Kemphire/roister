import { db } from "../../db/index.js";
import type { Campaign } from "../../db/schema/campaign.js";
import {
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
};

export async function createCampaign(input: CampaignCreateInput) {
	const campaign = await db.transaction(async (tx) => {
		return await insertCampaign(tx, input);
	});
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

async function uploadLeadCsv(campaignId: string, file: File) {
	
}

async function uploadIcpDoc(campaignId:string, file: File) {
	
}