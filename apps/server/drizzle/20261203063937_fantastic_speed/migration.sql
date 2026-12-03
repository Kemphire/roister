CREATE TYPE "campaign_steps_enum" AS ENUM('import', 'preprocessing', 'prompt_gen', 'company_fit', 'title_fit', 'post_fit_check');--> statement-breakpoint
CREATE TYPE "lead_step_status" AS ENUM('pending', 'passed', 'dropped', 'failed', 'skipped');--> statement-breakpoint
CREATE TABLE "campaign_prompts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"campaignId" uuid NOT NULL,
	"version" integer NOT NULL,
	"kind" varchar(100) NOT NULL,
	"content" text,
	"isActive" boolean NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_prompts_campaign_id_version_kind_unique" UNIQUE("campaignId","version","kind")
);
--> statement-breakpoint
CREATE TABLE "campaign_steps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"campaignId" uuid NOT NULL,
	"stepKey" "campaign_steps_enum" NOT NULL,
	"status" "status" DEFAULT 'pending'::"status" NOT NULL,
	"attempt" integer DEFAULT 0 NOT NULL,
	"cursorRow" integer DEFAULT 0 NOT NULL,
	"total" integer DEFAULT 0 NOT NULL,
	"processed" integer DEFAULT 0 NOT NULL,
	"passed" integer DEFAULT 0 NOT NULL,
	"dropped" integer DEFAULT 0 NOT NULL,
	"startedAt" timestamp,
	"completedAt" timestamp,
	"lastError" text,
	"config" jsonb DEFAULT '{}',
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"deleted_at" timestamp,
	CONSTRAINT "campaign_steps_campaign_id_step_key_unique" UNIQUE("campaignId","stepKey")
);
--> statement-breakpoint
CREATE TABLE "step_batches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"campaignStepId" uuid NOT NULL,
	"batchNo" integer NOT NULL,
	"fromRow" integer NOT NULL,
	"toRow" integer NOT NULL,
	"status" "status" DEFAULT 'pending'::"status" NOT NULL,
	"attempt" integer DEFAULT 0 NOT NULL,
	"startedAt" timestamp,
	"completedAt" timestamp,
	"lastError" text,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "step_batches_step_id_batch_no_unique" UNIQUE("campaignStepId","batchNo")
);
--> statement-breakpoint
CREATE TABLE "lead_step_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"campaignId" uuid NOT NULL,
	"leadId" uuid,
	"stepKey" "campaign_steps_enum" NOT NULL,
	"status" "lead_step_status" DEFAULT 'pending'::"lead_step_status" NOT NULL,
	"verdict" varchar(255) NOT NULL,
	"reason" text,
	"promptId" uuid,
	"attempt" integer DEFAULT 0 NOT NULL,
	"details" jsonb DEFAULT '{}',
	"processedAt" timestamp,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "lead_step_results_campaign_step_lead_unique" UNIQUE("campaignId","stepKey","leadId")
);
--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "rowNum" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_campaign_id_row_num_unique" UNIQUE("campaignId","rowNum");--> statement-breakpoint
CREATE INDEX "lead_step_results_lookup_idx" ON "lead_step_results" ("campaignId","stepKey","status");--> statement-breakpoint
ALTER TABLE "campaign_prompts" ADD CONSTRAINT "campaign_prompts_campaignId_campaigns_id_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "campaign_steps" ADD CONSTRAINT "campaign_steps_campaignId_campaigns_id_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "step_batches" ADD CONSTRAINT "step_batches_campaignStepId_campaign_steps_id_fkey" FOREIGN KEY ("campaignStepId") REFERENCES "campaign_steps"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "lead_step_results" ADD CONSTRAINT "lead_step_results_campaignId_campaigns_id_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "lead_step_results" ADD CONSTRAINT "lead_step_results_leadId_leads_id_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "lead_step_results" ADD CONSTRAINT "lead_step_results_promptId_campaign_prompts_id_fkey" FOREIGN KEY ("promptId") REFERENCES "campaign_prompts"("id");