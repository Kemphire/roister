import type { Campaign, CampaignStep } from "@db/schema/campaign";
import { api, throwIfNotOk } from "@/lib/api";

export type CampaignStats = {
	totalLeadsProcessed: number;
	totalImported: number;
	leftAfterPruning: number;
	companyFitTrue: number;
	titleFitTrue: number;
};

export type CampaignDetail = {
	campaign: Campaign;
	steps: CampaignStep[];
	stats: CampaignStats;
	progress: number;
};

export async function listCampaigns(
	page = 1,
	limit = 10,
): Promise<{
	campaigns: Campaign[];
	total: number;
	limit: number;
	page: number;
}> {
	const res = await api.campaigns.$get({
		query: { page: String(page), limit: String(limit) },
	});
	await throwIfNotOk(res, "List campaigns failed");
	// Dates serialize to strings over JSON; the UI never treats them as Date.
	// throwIfNotOk guarantees the success variant of the union.
	return (await res.json()) as unknown as {
		campaigns: Campaign[];
		total: number;
		limit: number;
		page: number;
	};
}

export async function createCampaign(input: {
	name: string;
	leadsFile: File;
	icpFile: File;
}): Promise<Campaign> {
	const res = await api.campaigns.$post({ form: input });
	await throwIfNotOk(res, "Create campaign failed");
	// Dates serialize to strings over JSON; the UI never treats them as Date.
	// throwIfNotOk guarantees the success variant of the union.
	return (await res.json()) as unknown as Campaign;
}

export async function getCampaign(id: string): Promise<CampaignDetail> {
	const res = await api.campaigns[":id"].$get({ param: { id } });
	await throwIfNotOk(res, "Load campaign failed");
	// Dates serialize to strings over JSON; the UI never treats them as Date.
	// throwIfNotOk guarantees the success variant of the union.
	return (await res.json()) as unknown as CampaignDetail;
}

export async function pauseCampaign(id: string): Promise<Campaign> {
	const res = await api.campaigns[":id"].$patch({
		param: { id },
		json: { newStatus: "paused" },
	});
	await throwIfNotOk(res, "Pause campaign failed");
	// Dates serialize to strings over JSON; the UI never treats them as Date.
	// throwIfNotOk guarantees the success variant of the union.
	return (await res.json()) as unknown as Campaign;
}

export async function resumeCampaign(id: string): Promise<Campaign> {
	const res = await api.campaigns[":id"].$patch({
		param: { id },
		json: { newStatus: "pending" },
	});
	await throwIfNotOk(res, "Resume campaign failed");
	// Dates serialize to strings over JSON; the UI never treats them as Date.
	// throwIfNotOk guarantees the success variant of the union.
	return (await res.json()) as unknown as Campaign;
}

export async function deleteCampaign(id: string): Promise<Campaign> {
	const res = await api.campaigns[":id"].$delete({ param: { id } });
	await throwIfNotOk(res, "Delete campaign failed");
	// Dates serialize to strings over JSON; the UI never treats them as Date.
	// throwIfNotOk guarantees the success variant of the union.
	return (await res.json()) as unknown as Campaign;
}
