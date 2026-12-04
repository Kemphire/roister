import { db } from "@db";
import { campaignPrompts } from "@db/schema/campaign";
import { and, desc, eq } from "drizzle-orm";

export async function saveActivePrompts(input: {
	campaignId: string;
	companyFitPrompt: string;
	titleFitPrompt: string;
}): Promise<void> {
	const { campaignId, companyFitPrompt, titleFitPrompt } = input;

	await db.transaction(async (tx) => {
		const [latest] = await tx
			.select({ version: campaignPrompts.version })
			.from(campaignPrompts)
			.where(eq(campaignPrompts.campaignId, campaignId))
			.orderBy(desc(campaignPrompts.version))
			.limit(1);

		const version = (latest?.version ?? 0) + 1;

		await tx
			.update(campaignPrompts)
			.set({ isActive: false })
			.where(
				and(
					eq(campaignPrompts.campaignId, campaignId),
					eq(campaignPrompts.isActive, true),
				),
			);

		await tx
			.insert(campaignPrompts)
			.values([
				{
					campaignId,
					version,
					kind: "company_fit",
					content: companyFitPrompt,
					isActive: true,
				},
				{
					campaignId,
					version,
					kind: "title_fit",
					content: titleFitPrompt,
					isActive: true,
				},
			])
			.onConflictDoNothing();
	});
}

export async function getActivePrompt(
	campaignId: string,
	kind: "company_fit" | "title_fit",
): Promise<{ id: string; content: string } | undefined> {
	const [row] = await db
		.select({ id: campaignPrompts.id, content: campaignPrompts.content })
		.from(campaignPrompts)
		.where(
			and(
				eq(campaignPrompts.campaignId, campaignId),
				eq(campaignPrompts.kind, kind),
				eq(campaignPrompts.isActive, true),
			),
		)
		.limit(1);

	if (!row?.content) return undefined;
	return { id: row.id, content: row.content };
}

export async function hasActivePrompts(campaignId: string): Promise<boolean> {
	const [row] = await db
		.select({ id: campaignPrompts.id })
		.from(campaignPrompts)
		.where(
			and(
				eq(campaignPrompts.campaignId, campaignId),
				eq(campaignPrompts.isActive, true),
			),
		)
		.limit(1);

	return row !== undefined;
}
