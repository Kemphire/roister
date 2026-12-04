ALTER TABLE "step_batches" ADD COLUMN "metadata" jsonb DEFAULT '{}';--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "company_fit" boolean;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "title_fit" boolean;--> statement-breakpoint
CREATE INDEX "leads_campaign_company_fit_true_idx" ON "leads" ("campaignId") WHERE "company_fit" is true;