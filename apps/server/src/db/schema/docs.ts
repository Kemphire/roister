import {
	integer,
	jsonb,
	pgEnum,
	pgTable,
	text,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";
import { campaignsTable } from "./campaign.js";

export const icpDocsProgressEnum = pgEnum("icpDocsProgress", [
	"parsed",
	"processing",
	"pending",
	"paused",
	"failed",
	"marked-to-delete",
]);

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
	metadata: jsonb().default({}),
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
	metadata: jsonb().default({}),
	createdAt: timestamp().notNull().defaultNow(),
	updatedAt: timestamp().notNull().defaultNow(),
	deletedAt: timestamp(),
});

export type IcpDoc = typeof icpDocsTable.$inferSelect;
export type IcpDocInput = typeof icpDocsTable.$inferInsert;

export type LeadDoc = typeof leadsDocs.$inferSelect;
export type LeadDocInput = typeof leadsDocs.$inferInsert;
