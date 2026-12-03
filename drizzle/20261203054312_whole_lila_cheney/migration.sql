ALTER TABLE "leads" RENAME CONSTRAINT "leads_email_key" TO "leads_campaign_id_email_unique";--> statement-breakpoint
ALTER TABLE "leads" DROP CONSTRAINT "leads_campaign_id_email_unique";--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_campaign_id_email_unique" UNIQUE("campaignId","email");