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

export type CampaignOverviewCounts = {
	/** import step: every CSV data row processed */
	totalImported: number;
	/** import step: rows inserted as leads */
	importedPassed: number;
	/** import step rows dropped for a blank email column */
	droppedBlankEmails: number;
	/** preprocessing drops with verdict "malformed" */
	droppedMalformedEmails: number;
	/** preprocessing drops with verdict "duplicate" */
	droppedDuplicates: number;
	/** preprocessing step: leads accepted after cleaning */
	afterCleaning: number;
	/** leads.companyFit is true */
	companyFitted: number;
	/** leads.titleFit is true */
	titleFitted: number;
	/** post_fit_check drops with verdict "personal_email" */
	droppedPersonalEmail: number;
	/** post_fit_check drops with verdict "domain_mismatch" */
	droppedDomainMismatch: number;
	/** leads where companyFit and titleFit are both true */
	finalQualifiedLeads: number;
};

export type CampaignOverview = {
	campaign: {
		id: string;
		name: string;
		status: Campaign["status"];
	};
	overview: CampaignOverviewCounts;
};

export type CampaignPrompts = {
	companyFitPrompt: string | null;
	titleFitPrompt: string | null;
};

export type CampaignFile = {
	kind: "icp" | "leads";
	fileName: string;
	fileUrl: string;
};

export type LeadFitFilter = "all" | "fit" | "no_fit" | "unevaluated";
export type LeadStatusFilter = "all" | "pending" | "pruned";

export type CampaignLead = {
	id: string;
	rowNum: number;
	email: string;
	firstName: string;
	organization: string | null;
	companyFit: boolean | null;
	titleFit: boolean | null;
};

export type CampaignLeadsResult = {
	leads: CampaignLead[];
	total: number;
};

export async function getCampaignLeads(
	id: string,
	params: {
		page: number;
		limit: number;
		companyFit: LeadFitFilter;
		titleFit: LeadFitFilter;
		status: LeadStatusFilter;
	},
): Promise<CampaignLeadsResult> {
	const res = await api.campaigns[":id"].leads.$get({
		param: { id },
		query: {
			page: String(params.page),
			limit: String(params.limit),
			companyFit: params.companyFit,
			titleFit: params.titleFit,
			status: params.status,
		},
	});
	await throwIfNotOk(res, "Load leads failed");
	// Dates serialize to strings over JSON; the UI never treats them as Date.
	// throwIfNotOk guarantees the success variant of the union.
	return (await res.json()) as unknown as CampaignLeadsResult;
}

export async function exportCampaignLeads(
	id: string,
	params: {
		companyFit: LeadFitFilter;
		titleFit: LeadFitFilter;
		status: LeadStatusFilter;
	},
): Promise<void> {
	const res = await api.campaigns[":id"].leads.export.$get({
		param: { id },
		query: {
			companyFit: params.companyFit,
			titleFit: params.titleFit,
			status: params.status,
		},
	});
	await throwIfNotOk(res, "Export leads failed");
	const blob = await res.blob();
	// Parse filename from Content-Disposition, fallback "leads.csv".
	const fileName =
		/^attachment; filename="([^"]+)"$/.exec(
			res.headers.get("content-disposition") ?? "",
		)?.[1] ?? "leads.csv";
	const url = URL.createObjectURL(blob);
	const anchor = document.createElement("a");
	anchor.href = url;
	anchor.download = fileName;
	document.body.appendChild(anchor);
	anchor.click();
	anchor.remove();
	URL.revokeObjectURL(url);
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

export async function getCampaign(id: string): Promise<CampaignDetail> {
	const res = await api.campaigns[":id"].$get({ param: { id } });
	await throwIfNotOk(res, "Load campaign failed");
	// Dates serialize to strings over JSON; the UI never treats them as Date.
	// throwIfNotOk guarantees the success variant of the union.
	return (await res.json()) as unknown as CampaignDetail;
}

export async function getCampaignPrompts(id: string): Promise<CampaignPrompts> {
	const res = await api.campaigns[":id"].prompt.$get({ param: { id } });
	await throwIfNotOk(res, "Load prompts failed");
	// Dates serialize to strings over JSON; the UI never treats them as Date.
	// throwIfNotOk guarantees the success variant of the union.
	return (await res.json()) as unknown as CampaignPrompts;
}

export async function getCampaignOverview(
	id: string,
): Promise<CampaignOverview> {
	const res = await api.campaigns[":id"].overview.$get({ param: { id } });
	await throwIfNotOk(res, "Load overview failed");
	// Dates serialize to strings over JSON; the UI never treats them as Date.
	// throwIfNotOk guarantees the success variant of the union.
	return (await res.json()) as unknown as CampaignOverview;
}

export async function getCampaignFiles(
	id: string,
): Promise<{ files: CampaignFile[] }> {
	const res = await api.campaigns[":id"].files.$get({ param: { id } });
	await throwIfNotOk(res, "Load files failed");
	// Dates serialize to strings over JSON; the UI never treats them as Date.
	// throwIfNotOk guarantees the success variant of the union.
	return (await res.json()) as unknown as { files: CampaignFile[] };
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
