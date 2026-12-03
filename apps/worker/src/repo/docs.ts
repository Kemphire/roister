import {
	type IcpDoc,
	type IcpDocInput,
	icpDocsTable,
	type LeadDoc,
	type LeadDocInput,
	leadsDocs,
} from "@roister/server/src/db/schema/docs.js";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "../db/index.js";

export async function getIcpDoc(id: string): Promise<IcpDoc | undefined> {
	const [doc] = await db
		.select()
		.from(icpDocsTable)
		.where(and(eq(icpDocsTable.id, id), isNull(icpDocsTable.deletedAt)));
	return doc;
}

export async function updateIcpDoc(
	id: string,
	patch: Partial<IcpDocInput>,
): Promise<IcpDoc> {
	const [doc] = await db
		.update(icpDocsTable)
		.set({ updatedAt: new Date(), ...patch })
		.where(and(eq(icpDocsTable.id, id), isNull(icpDocsTable.deletedAt)))
		.returning();

	if (!doc) throw new Error(`icp doc not found: ${id}`);
	return doc;
}

export async function getLeadDoc(id: string): Promise<LeadDoc | undefined> {
	const [doc] = await db
		.select()
		.from(leadsDocs)
		.where(and(eq(leadsDocs.id, id), isNull(leadsDocs.deletedAt)));
	return doc;
}

export async function updateLeadDoc(
	id: string,
	patch: Partial<LeadDocInput>,
): Promise<LeadDoc> {
	const [doc] = await db
		.update(leadsDocs)
		.set({ updatedAt: new Date(), ...patch })
		.where(and(eq(leadsDocs.id, id), isNull(leadsDocs.deletedAt)))
		.returning();

	if (!doc) throw new Error(`lead doc not found: ${id}`);
	return doc;
}
