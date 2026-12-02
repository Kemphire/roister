import { and, eq, isNull } from "drizzle-orm";
import type { DBExecutor } from "../../db/index.js";
import {
	type Campaign,
	type CampaignInput,
	campaignsTable,
} from "../../db/schema/campaign.js";
import { NotFoundError } from "../../error.js";
import {
	icpDocsTable,
	leadsDocs,
	type IcpDocInput,
	type LeadDocInput,
} from "../../db/schema/docs.js";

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
			and(eq(campaignsTable.userId, userId), isNull(campaignsTable.deleted_at)),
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
				isNull(campaignsTable.deleted_at),
			),
		);
	if (!campaign) throw new NotFoundError("campaign not found");
	return campaign;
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
		.set({ deleted_at: new Date() })
		.where(
			and(
				eq(campaignsTable.id, id),
				eq(campaignsTable.userId, userId),
				isNull(campaignsTable.deleted_at),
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
				isNull(campaignsTable.deleted_at),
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
