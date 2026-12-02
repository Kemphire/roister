import { jsonb, pgTable, timestamp, uuid, varchar } from "drizzle-orm/pg-core";
import { campaignsTable } from "./campaign.js";

export type Status = "fit" | "not_fit" | "pruned" | "invalid";

export const leadsTable = pgTable("leads", {
	id: uuid().primaryKey().defaultRandom(),
	campaignId: uuid()
		.references(() => campaignsTable.id, {
			onDelete: "cascade",
		})
		.notNull(),
	fullName: varchar({ length: 1024 }).notNull(),
	firstName: varchar({ length: 1024 }).notNull(),
	lastName: varchar({ length: 1024 }).notNull(),
	title: varchar({ length: 255 }).notNull(),
	organization: varchar({ length: 255 }),
	email: varchar({ length: 1024 }).notNull().unique(),
	status: varchar({ length: 255 }).$type<Status>().notNull(),
	metadata: jsonb().default({}),
	createdAt: timestamp().notNull().defaultNow(),
	updated_at: timestamp().notNull().defaultNow(),
	deleted_at: timestamp(),
});

export type Lead = typeof leadsTable.$inferSelect;
export type LeadInput = typeof leadsTable.$inferInsert;
