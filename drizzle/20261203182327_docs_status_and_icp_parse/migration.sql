CREATE TYPE "docs_status" AS ENUM('pending', 'processing', 'parsed', 'failed', 'paused', 'marked-to-delete');--> statement-breakpoint
ALTER TYPE "campaign_steps_enum" ADD VALUE 'icp_parse' BEFORE 'preprocessing';--> statement-breakpoint
ALTER TABLE "lead_docs" RENAME COLUMN "updatedAt" TO "updated_at";--> statement-breakpoint
ALTER TABLE "lead_docs" RENAME COLUMN "deletedAt" TO "deleted_at";--> statement-breakpoint
ALTER TABLE "icp_docs" ADD COLUMN "status" "docs_status" DEFAULT 'pending'::"docs_status" NOT NULL;--> statement-breakpoint
ALTER TABLE "lead_docs" ADD COLUMN "status" "docs_status" DEFAULT 'pending'::"docs_status" NOT NULL;--> statement-breakpoint
DROP TYPE "icpDocsProgress";