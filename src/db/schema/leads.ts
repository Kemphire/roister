import {
	index,
	integer,
	jsonb,
	pgEnum,
	pgTable,
	text,
	timestamp,
	unique,
	uuid,
	varchar,
} from "drizzle-orm/pg-core";
import { campaignPrompts, campaignStepsEnum, campaignsTable } from "./campaign";

export type Status = "pending" | "fit" | "not_fit" | "pruned" | "invalid";

export type LeadMetadata = {
	extra?: Record<string, string>;
};

export const leadsTable = pgTable(
	"leads",
	{
		id: uuid().primaryKey().defaultRandom(),
		rowNum: integer().notNull(),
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
		email: varchar({ length: 1024 }).notNull(),
		status: varchar({ length: 255 }).$type<Status>().notNull(),
		metadata: jsonb().$type<LeadMetadata>().default({}),
		createdAt: timestamp().notNull().defaultNow(),
		updatedAt: timestamp("updated_at").notNull().defaultNow(),
		deletedAt: timestamp("deleted_at"),
	},
	(t) => [
		unique("leads_campaign_id_row_num_unique").on(t.campaignId, t.rowNum),
	],
);

export type LeadStepResultDetails = {
	csvRow?: number;
	missing?: string[];
	tooLong?: string[];
	[key: string]: unknown;
};

export const leadStepStatusEnum = pgEnum("lead_step_status", [
	"pending",
	"passed",
	"dropped",
	"failed",
	"skipped",
]);

export const leadStepResults = pgTable(
	"lead_step_results",
	{
		id: uuid().primaryKey().defaultRandom(),
		campaignId: uuid()
			.references(() => campaignsTable.id, { onDelete: "cascade" })
			.notNull(),
		leadId: uuid().references(() => leadsTable.id, { onDelete: "cascade" }),
		stepKey: campaignStepsEnum().notNull(),
		status: leadStepStatusEnum().notNull().default("pending"),
		verdict: varchar({ length: 255 })
			.$type<
				| "fit"
				| "no_fit"
				| "blank_email"
				| "malformed"
				| "duplicate"
				| "personal_email"
				| "domain_mismatch"
				| "ok"
			>()
			.notNull(),
		reason: text(),
		promptId: uuid().references(() => campaignPrompts.id),
		attempt: integer().notNull().default(0),
		details: jsonb().$type<LeadStepResultDetails>().default({}),
		processedAt: timestamp(),
		createdAt: timestamp().notNull().defaultNow(),
		updatedAt: timestamp("updated_at").notNull().defaultNow(),
	},
	(t) => [
		unique("lead_step_results_campaign_step_lead_unique").on(
			t.campaignId,
			t.stepKey,
			t.leadId,
		),
		index("lead_step_results_lookup_idx").on(t.campaignId, t.stepKey, t.status),
	],
);

export type LeadStepResult = typeof leadStepResults.$inferSelect;
export type LeadStepResultInput = typeof leadStepResults.$inferInsert;

export type Lead = typeof leadsTable.$inferSelect;
export type LeadInput = typeof leadsTable.$inferInsert;
