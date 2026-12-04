import {
	boolean,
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
import { usersTable } from "./user";

export const statusEnum = pgEnum("status", [
	"completed",
	"processing",
	"pending",
	"paused",
	"failed",
]);

// Step metadata. prompt_gen records the LLM model and token/cost usage here.
export type CampaignStepMetadata = {
	model?: string;
	usage?: {
		inputTokens: number;
		outputTokens: number;
		totalTokens: number;
	};
	costUsd?: number;
	durationMs?: number;
	/** import step: tally of dropped CSV rows by reason (e.g. "missing_email") */
	droppedReasons?: Record<string, number>;
};

export const campaignsTable = pgTable("campaigns", {
	id: uuid().primaryKey().defaultRandom(),
	userId: uuid()
		.references(() => usersTable.id, { onDelete: "cascade" })
		.notNull(),
	name: varchar({ length: 512 }).notNull(),
	status: statusEnum().notNull().default("pending"),
	metadata: jsonb().default({}),
	createdAt: timestamp().notNull().defaultNow(),
	updatedAt: timestamp("updated_at").notNull().defaultNow(),
	deletedAt: timestamp("deleted_at"),
});

// "import" (leads csv) and "icp_parse" (icp pdf -> markdown) start independently
// "preprocessing" waits for "import"; "prompt_gen" waits for "icp_parse"
// "company_fit" can only run once both "preprocessing" and "prompt_gen" are successful
// "title_fit" after "company_fit", only on leads who passes company_fit
// "post_fit_check" after "title_fit": prunes leads failing the email rules
// (personal provider / domain mismatch) among title_fit survivors
//
//                   ┌──────────────────┐
//            ┌────▶│ import (csv)     │────▶ preprocessing  ──┐
//  ┌────────┐│      └──────────────────┘                        ├──▶ company_fit ──▶ title_fit ──▶ post_fit_check
//  │campaign│┤      ┌──────────────────┐                        │
//  └────────┘└────▶│ icp_parse (pdf)  │────▶ prompt_gen ──────┘
//                   └──────────────────┘
export const campaignStepsEnum = pgEnum("campaign_steps_enum", [
	"import",
	"icp_parse",
	"preprocessing",
	"prompt_gen",
	"company_fit",
	"title_fit",
	"post_fit_check",
]);

export const campaignSteps = pgTable(
	"campaign_steps",
	{
		id: uuid().primaryKey().defaultRandom(),
		campaignId: uuid()
			.references(() => campaignsTable.id, { onDelete: "cascade" })
			.notNull(),
		stepKey: campaignStepsEnum().notNull(),
		status: statusEnum().notNull().default("pending"),
		attempt: integer().notNull().default(0),
		cursorRow: integer().notNull().default(0),
		total: integer().notNull().default(0),
		processed: integer().notNull().default(0),
		passed: integer().notNull().default(0),
		dropped: integer().notNull().default(0),
		startedAt: timestamp(),
		completedAt: timestamp(),
		lastError: text(),
		metadata: jsonb().$type<CampaignStepMetadata>().default({}),
		createdAt: timestamp().notNull().defaultNow(),
		updatedAt: timestamp("updated_at").notNull().defaultNow(),
		deletedAt: timestamp("deleted_at"),
	},
	(t) => [
		unique("campaign_steps_campaign_id_step_key_unique").on(
			t.campaignId,
			t.stepKey,
		),
	],
);

// Per-batch LLM accounting for fit-check steps (company_fit / title_fit),
// summed into the campaign step's metadata when the step completes.
export type FitBatchMetadata = {
	model?: string;
	usage?: {
		inputTokens: number;
		outputTokens: number;
		totalTokens: number;
	};
	costUsd?: number;
	durationMs?: number;
};

export const stepBatches = pgTable(
	"step_batches",
	{
		id: uuid().primaryKey().defaultRandom(),
		campaignStepId: uuid()
			.references(() => campaignSteps.id, { onDelete: "cascade" })
			.notNull(),
		batchNo: integer().notNull(),
		fromRow: integer().notNull(),
		toRow: integer().notNull(),
		status: statusEnum().notNull().default("pending"),
		attempt: integer().notNull().default(0),
		startedAt: timestamp(),
		completedAt: timestamp(),
		lastError: text(),
		metadata: jsonb().$type<FitBatchMetadata>().default({}),
		createdAt: timestamp().notNull().defaultNow(),
		updatedAt: timestamp("updated_at").notNull().defaultNow(),
	},
	(t) => [
		unique("step_batches_step_id_batch_no_unique").on(
			t.campaignStepId,
			t.batchNo,
		),
	],
);

export const campaignPrompts = pgTable(
	"campaign_prompts",
	{
		id: uuid().primaryKey().defaultRandom(),
		campaignId: uuid()
			.references(() => campaignsTable.id, { onDelete: "cascade" })
			.notNull(),
		version: integer().notNull(),
		kind: varchar({ length: 100 })
			.$type<"company_fit" | "title_fit">()
			.notNull(),
		content: text(),
		isActive: boolean().notNull(),
		createdAt: timestamp().notNull().defaultNow(),
		updatedAt: timestamp("updated_at").notNull().defaultNow(),
	},
	(t) => [
		unique("campaign_prompts_campaign_id_version_kind_unique").on(
			t.campaignId,
			t.version,
			t.kind,
		),
	],
);

export type Campaign = typeof campaignsTable.$inferSelect;
export type CampaignInput = typeof campaignsTable.$inferInsert;
export type CampaignStatus = (typeof statusEnum.enumValues)[number];
export type CampaignStep = typeof campaignSteps.$inferSelect;
export type CampaignStepInput = typeof campaignSteps.$inferInsert;
export type CampaignStepKey = (typeof campaignStepsEnum.enumValues)[number];
export type StepBatch = typeof stepBatches.$inferSelect;
export type StepBatchInput = typeof stepBatches.$inferInsert;
