import type { DBExecutor } from "@db";
import {
	type Campaign,
	type CampaignInput,
	type CampaignStep,
	campaignPrompts,
	campaignSteps,
	campaignsTable,
} from "@db/schema/campaign";
import {
	type IcpDoc,
	type IcpDocInput,
	icpDocsTable,
	type LeadDoc,
	type LeadDocInput,
	leadsDocs,
} from "@db/schema/docs";
import { leadStepResults, leadsTable } from "@db/schema/leads";
import {
	and,
	asc,
	desc,
	eq,
	inArray,
	isNull,
	ne,
	type SQL,
	sql,
} from "drizzle-orm";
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

export type CampaignOverviewCounts = {
	/** import step: campaignSteps.total — every CSV data row processed */
	totalImported: number;
	/** import step: campaignSteps.passed — rows inserted as leads */
	importedPassed: number;
	/** import step metadata tally of rows dropped for a blank email column */
	droppedBlankEmails: number;
	/** preprocessing drops with verdict "malformed" (invalid email format) */
	droppedMalformedEmails: number;
	/** preprocessing drops with verdict "duplicate" */
	droppedDuplicates: number;
	/** preprocessing step: campaignSteps.passed — leads accepted after cleaning */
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

/** Funnel counters for a completed campaign's overview endpoint. */
export async function getOverviewCounts(
	ex: DBExecutor,
	campaignId: string,
): Promise<CampaignOverviewCounts> {
	const stepRows = await ex
		.select({
			stepKey: campaignSteps.stepKey,
			total: campaignSteps.total,
			passed: campaignSteps.passed,
			metadata: campaignSteps.metadata,
		})
		.from(campaignSteps)
		.where(
			and(
				eq(campaignSteps.campaignId, campaignId),
				inArray(campaignSteps.stepKey, ["import", "preprocessing"]),
			),
		);

	const importStep = stepRows.find((step) => step.stepKey === "import");
	const preprocessingStep = stepRows.find(
		(step) => step.stepKey === "preprocessing",
	);

	const [leadRow] = await ex
		.select({
			companyFitTrue: sql<number>`count(*) filter (where ${leadsTable.companyFit} is true)`,
			titleFitTrue: sql<number>`count(*) filter (where ${leadsTable.titleFit} is true)`,
			bothFitTrue: sql<number>`count(*) filter (where ${leadsTable.companyFit} is true and ${leadsTable.titleFit} is true)`,
		})
		.from(leadsTable)
		.where(
			and(eq(leadsTable.campaignId, campaignId), isNull(leadsTable.deletedAt)),
		);

	const [resultRow] = await ex
		.select({
			droppedMalformed: sql<number>`count(*) filter (where ${leadStepResults.stepKey} = 'preprocessing' and ${leadStepResults.status} = 'dropped' and ${leadStepResults.verdict} = 'malformed')`,
			droppedDuplicate: sql<number>`count(*) filter (where ${leadStepResults.stepKey} = 'preprocessing' and ${leadStepResults.status} = 'dropped' and ${leadStepResults.verdict} = 'duplicate')`,
			droppedPersonalEmail: sql<number>`count(*) filter (where ${leadStepResults.stepKey} = 'post_fit_check' and ${leadStepResults.status} = 'dropped' and ${leadStepResults.verdict} = 'personal_email')`,
			droppedDomainMismatch: sql<number>`count(*) filter (where ${leadStepResults.stepKey} = 'post_fit_check' and ${leadStepResults.status} = 'dropped' and ${leadStepResults.verdict} = 'domain_mismatch')`,
		})
		.from(leadStepResults)
		.where(
			and(
				eq(leadStepResults.campaignId, campaignId),
				inArray(leadStepResults.stepKey, ["preprocessing", "post_fit_check"]),
			),
		);

	return {
		totalImported: importStep?.total ?? 0,
		importedPassed: importStep?.passed ?? 0,
		droppedBlankEmails:
			importStep?.metadata?.droppedReasons?.missing_email ?? 0,
		droppedMalformedEmails: Number(resultRow?.droppedMalformed ?? 0),
		droppedDuplicates: Number(resultRow?.droppedDuplicate ?? 0),
		afterCleaning: preprocessingStep?.passed ?? 0,
		companyFitted: Number(leadRow?.companyFitTrue ?? 0),
		titleFitted: Number(leadRow?.titleFitTrue ?? 0),
		droppedPersonalEmail: Number(resultRow?.droppedPersonalEmail ?? 0),
		droppedDomainMismatch: Number(resultRow?.droppedDomainMismatch ?? 0),
		finalQualifiedLeads: Number(leadRow?.bothFitTrue ?? 0),
	};
}

export type ActivePrompt = {
	kind: "company_fit" | "title_fit";
	content: string | null;
};

export type CampaignLeadFilters = {
	companyFit: "all" | "fit" | "no_fit" | "unevaluated";
	titleFit: "all" | "fit" | "no_fit" | "unevaluated";
	status: "all" | "pending" | "pruned";
};

export type CampaignLeadItem = {
	id: string;
	rowNum: number;
	email: string;
	firstName: string;
	organization: string | null;
	companyFit: boolean | null;
	titleFit: boolean | null;
};

/** Tri-state boolean filter → SQL predicate; "all" adds no condition. */
function fitCondition(
	column: typeof leadsTable.companyFit,
	value: CampaignLeadFilters["companyFit"],
): SQL | undefined {
	switch (value) {
		case "fit":
			return eq(column, true);
		case "no_fit":
			return eq(column, false);
		case "unevaluated":
			return isNull(column);
	}
}

/** "pending" excludes pruned leads; "pruned"/"all" opt into them. */
function statusCondition(
	value: CampaignLeadFilters["status"],
): SQL | undefined {
	switch (value) {
		case "pending":
			return ne(leadsTable.status, "pruned");
		case "pruned":
			return eq(leadsTable.status, "pruned");
	}
}

function campaignLeadWhere(campaignId: string, filters: CampaignLeadFilters) {
	const conditions: (SQL | undefined)[] = [
		eq(leadsTable.campaignId, campaignId),
		isNull(leadsTable.deletedAt),
		fitCondition(leadsTable.companyFit, filters.companyFit),
		fitCondition(leadsTable.titleFit, filters.titleFit),
		statusCondition(filters.status),
	];
	return and(...conditions);
}

/** One page of campaign leads plus the filtered total, for pagination. */
export async function listCampaignLeads(
	ex: DBExecutor,
	campaignId: string,
	filters: CampaignLeadFilters,
	page: number,
	limit: number,
): Promise<{ leads: CampaignLeadItem[]; total: number }> {
	const where = campaignLeadWhere(campaignId, filters);
	const offset = (page - 1) * limit;

	const [leads, [countRow]] = await Promise.all([
		ex
			.select({
				id: leadsTable.id,
				rowNum: leadsTable.rowNum,
				email: leadsTable.email,
				firstName: leadsTable.firstName,
				organization: leadsTable.organization,
				companyFit: leadsTable.companyFit,
				titleFit: leadsTable.titleFit,
			})
			.from(leadsTable)
			.where(where)
			.orderBy(asc(leadsTable.rowNum))
			.limit(limit)
			.offset(offset),
		ex.select({ total: sql<number>`count(*)` }).from(leadsTable).where(where),
	]);

	return { leads, total: Number(countRow?.total ?? 0) };
}

export type LeadExportRow = {
	email: string;
	firstName: string;
	organization: string | null;
	companyFit: boolean | null;
	titleFit: boolean | null;
};

/** All matching leads for CSV export, in import order. No pagination. */
export async function getExportLeads(
	ex: DBExecutor,
	campaignId: string,
	filters: CampaignLeadFilters,
): Promise<LeadExportRow[]> {
	return await ex
		.select({
			email: leadsTable.email,
			firstName: leadsTable.firstName,
			organization: leadsTable.organization,
			companyFit: leadsTable.companyFit,
			titleFit: leadsTable.titleFit,
		})
		.from(leadsTable)
		.where(campaignLeadWhere(campaignId, filters))
		.orderBy(asc(leadsTable.rowNum));
}

/** The campaign's current (isActive) prompt of each kind, if generated. */
export async function getActivePrompts(
	ex: DBExecutor,
	campaignId: string,
): Promise<ActivePrompt[]> {
	return await ex
		.select({ kind: campaignPrompts.kind, content: campaignPrompts.content })
		.from(campaignPrompts)
		.where(
			and(
				eq(campaignPrompts.campaignId, campaignId),
				eq(campaignPrompts.isActive, true),
			),
		);
}

/** Latest uploaded ICP doc row for a campaign, if any. */
export async function getLatestIcpDoc(
	ex: DBExecutor,
	campaignId: string,
): Promise<IcpDoc | undefined> {
	const [doc] = await ex
		.select()
		.from(icpDocsTable)
		.where(
			and(
				eq(icpDocsTable.campaignId, campaignId),
				isNull(icpDocsTable.deletedAt),
			),
		)
		.orderBy(desc(icpDocsTable.createdAt))
		.limit(1);

	return doc;
}

/** Latest uploaded leads CSV doc row for a campaign, if any. */
export async function getLatestLeadDoc(
	ex: DBExecutor,
	campaignId: string,
): Promise<LeadDoc | undefined> {
	const [doc] = await ex
		.select()
		.from(leadsDocs)
		.where(
			and(eq(leadsDocs.campaignId, campaignId), isNull(leadsDocs.deletedAt)),
		)
		.orderBy(desc(leadsDocs.createdAt))
		.limit(1);

	return doc;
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
