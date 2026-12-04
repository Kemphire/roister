import type { Campaign } from "@db/schema/campaign";
import { api, throwIfNotOk } from "@/lib/api";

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
