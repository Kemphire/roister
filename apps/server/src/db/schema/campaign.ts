import {
	jsonb,
	pgEnum,
	pgTable,
	timestamp,
	uuid,
	varchar,
} from "drizzle-orm/pg-core";
import { usersTable } from "./user.js";

export const statusEnum = pgEnum("status", [
	"completed",
	"processing",
	"pending",
	"paused",
	"failed",
]);

export const campaignsTable = pgTable("campaigns", {
	id: uuid().primaryKey().defaultRandom(),
	userId: uuid()
		.references(() => usersTable.id, { onDelete: "cascade" })
		.notNull(),
	name: varchar({ length: 512 }).notNull(),
	status: statusEnum().notNull().default("pending"),
	metadata: jsonb().default({}),
	createdAt: timestamp().notNull().defaultNow(),
	updated_at: timestamp().notNull().defaultNow(),
	deleted_at: timestamp(),
});

export type Campaign = typeof campaignsTable.$inferSelect;
export type CampaignInput = typeof campaignsTable.$inferInsert;
export type CampaignStatus = (typeof statusEnum.enumValues)[number];
