import {
	integer,
	jsonb,
	pgEnum,
	pgTable,
	text,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";
import { campaignsTable } from "./campaign";

export const docsStatusEnum = pgEnum("docs_status", [
	"pending",
	"processing",
	"parsed",
	"failed",
	"paused",
	"marked-to-delete",
]);

export type IcpDocMetadata = {
	pdfUrl?: string;
	mdUrl?: string;
	pageCount?: number;
	charCount?: number;
	error?: string;
};

export type LeadDocMetadata = {
	fileUrl?: string;
	detectedColumns?: Record<string, string>;
	missingColumns?: string[];
	validatedAt?: string;
	error?: string;
	rowCounts?: { total: number; dropped: number; passed: number };
};

export const icpDocsTable = pgTable("icp_docs", {
	id: uuid().primaryKey().defaultRandom(),
	campaignId: uuid()
		.references(() => campaignsTable.id, {
			onDelete: "cascade",
		})
		.notNull(),
	fileName: text().notNull(),
	mimeType: text(),
	fileSize: integer(),
	metadata: jsonb().$type<IcpDocMetadata>().default({}),
	status: docsStatusEnum().notNull().default("pending"),
	mdKey: text(),
	pdfKey: text(),
	createdAt: timestamp().notNull().defaultNow(),
	updatedAt: timestamp("updated_at").notNull().defaultNow(),
	deletedAt: timestamp("deleted_at"),
});

export const leadsDocs = pgTable("lead_docs", {
	id: uuid().primaryKey().defaultRandom(),
	campaignId: uuid()
		.references(() => campaignsTable.id, {
			onDelete: "cascade",
		})
		.notNull(),
	fileName: text().notNull(),
	mimeType: text(),
	fileSize: integer(),
	fileKey: text(),
	metadata: jsonb().$type<LeadDocMetadata>().default({}),
	status: docsStatusEnum().notNull().default("pending"),
	createdAt: timestamp().notNull().defaultNow(),
	updatedAt: timestamp("updated_at").notNull().defaultNow(),
	deletedAt: timestamp("deleted_at"),
});

export type IcpDoc = typeof icpDocsTable.$inferSelect;
export type IcpDocInput = typeof icpDocsTable.$inferInsert;

export type LeadDoc = typeof leadsDocs.$inferSelect;
export type LeadDocInput = typeof leadsDocs.$inferInsert;
