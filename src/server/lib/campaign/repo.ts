import type { DBExecutor } from "@db";
import {
	type Campaign,
	type CampaignInput,
	type CampaignStep,
	campaignSteps,
	campaignsTable,
} from "@db/schema/campaign";
import {
	type IcpDocInput,
	icpDocsTable,
	type LeadDocInput,
	leadsDocs,
} from "@db/schema/docs";
import { leadsTable } from "@db/schema/leads";
import { and, eq, isNull, sql } from "drizzle-orm";
import { NotFoundError } from "../../error";

export async function getCampaigns(
	ex: DBExecutor,
	userId: string,
	page: number,
	limit: number,
): Promise<Campaign[]> {
	const offset = (page - 1) * limit;
	const campaigns = await ex
		.select()
		.from(campaignsTable)
		.where(
			and(eq(campaignsTable.userId, userId), isNull(campaignsTable.deletedAt)),
		)
		.limit(limit)
		.offset(offset);

	return campaigns;
}

export async function getCampaignById(
	ex: DBExecutor,
	userId: string,
	id: string,
): Promise<Campaign> {
	const [campaign] = await ex
		.select()
		.from(campaignsTable)
		.where(
			and(
				eq(campaignsTable.id, id),
				eq(campaignsTable.userId, userId),
				isNull(campaignsTable.deletedAt),
			),
		);
	if (!campaign) throw new NotFoundError("campaign not found");
	return campaign;
}

export async function getCampaignSteps(
	ex: DBExecutor,
	campaignId: string,
): Promise<CampaignStep[]> {
	return await ex
		.select()
		.from(campaignSteps)
		.where(eq(campaignSteps.campaignId, campaignId));
}

/** Live fit-verdict counts from the lead rows (booleans, not step counters). */
export async function countLeadFit(
	ex: DBExecutor,
	campaignId: string,
): Promise<{ companyFitTrue: number; titleFitTrue: number }> {
	const [row] = await ex
		.select({
			companyFitTrue: sql<number>`count(*) filter (where ${leadsTable.companyFit} is true)`,
			titleFitTrue: sql<number>`count(*) filter (where ${leadsTable.titleFit} is true)`,
		})
		.from(leadsTable)
		.where(
			and(eq(leadsTable.campaignId, campaignId), isNull(leadsTable.deletedAt)),
		);

	return {
		companyFitTrue: Number(row?.companyFitTrue ?? 0),
		titleFitTrue: Number(row?.titleFitTrue ?? 0),
	};
}

export async function insertCampaign(ex: DBExecutor, input: CampaignInput) {
	const [campaign] = await ex.insert(campaignsTable).values(input).returning();
	return campaign;
}

export async function deleteCampaign(
	ex: DBExecutor,
	userId: string,
	id: string,
) {
	const [campaign] = await ex
		.update(campaignsTable)
		.set({ deletedAt: new Date() })
		.where(
			and(
				eq(campaignsTable.id, id),
				eq(campaignsTable.userId, userId),
				isNull(campaignsTable.deletedAt),
			),
		)
		.returning();

	if (!campaign) throw new NotFoundError("campaign not found");
	return campaign;
}

export async function updateCampaign(
	ex: DBExecutor,
	userId: string,
	id: string,
	newStatus: "paused" | "pending",
) {
	const [campaign] = await ex
		.update(campaignsTable)
		.set({ status: newStatus })
		.where(
			and(
				eq(campaignsTable.id, id),
				eq(campaignsTable.userId, userId),
				isNull(campaignsTable.deletedAt),
			),
		)
		.returning();
	if (!campaign) throw new NotFoundError("campaign not found");
	return campaign;
}

export async function createIcpFile(ex: DBExecutor, input: IcpDocInput) {
	const [file] = await ex.insert(icpDocsTable).values(input).returning();
	return file;
}

export async function createLeadCsvFile(ex: DBExecutor, input: LeadDocInput) {
	const [file] = await ex.insert(leadsDocs).values(input).returning();
	return file;
}
