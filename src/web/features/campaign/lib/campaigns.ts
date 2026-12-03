import type { Campaign } from "@server/db/schema/campaign";
import { api } from "@/lib/api";

export class ApiError extends Error {
	status: number;
	code: string;

	constructor(status: number, code: string, message: string) {
		super(message);
		this.name = "ApiError";
		this.status = status;
		this.code = code;
	}
}

async function throwIfNotOk(res: Response, fallback: string): Promise<void> {
	if (res.ok) return;
	let message = fallback;
	let code = `HTTP_${res.status}`;
	try {
		const data = (await res.json()) as {
			error?: { code?: string; message?: string };
		};
		if (data.error?.message) message = data.error.message;
		if (data.error?.code) code = data.error.code;
	} catch {
		// keep fallback message
	}
	throw new ApiError(res.status, code, message);
}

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
