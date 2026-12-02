CREATE TYPE "status" AS ENUM('completed', 'processing', 'pending', 'paused', 'failed');--> statement-breakpoint
CREATE TYPE "icpDocsProgress" AS ENUM('parsed', 'processing', 'pending', 'paused', 'failed', 'marked-to-delete');--> statement-breakpoint
CREATE TABLE "campaigns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"userId" uuid NOT NULL,
	"name" varchar(512) NOT NULL,
	"status" "status" DEFAULT 'pending'::"status" NOT NULL,
	"metadata" jsonb DEFAULT '{}',
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"deleted_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "icp_docs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"campaignId" uuid NOT NULL,
	"fileName" text NOT NULL,
	"mimeType" text,
	"fileSize" integer,
	"metadata" jsonb DEFAULT '{}',
	"mdKey" text,
	"pdfKey" text,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"deleted_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "lead_docs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"campaignId" uuid NOT NULL,
	"fileName" text NOT NULL,
	"mimeType" text,
	"fileSize" integer,
	"fileKey" text,
	"metadata" jsonb DEFAULT '{}',
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	"deletedAt" timestamp
);
--> statement-breakpoint
CREATE TABLE "leads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"campaignId" uuid NOT NULL,
	"fullName" varchar(1024) NOT NULL,
	"firstName" varchar(1024) NOT NULL,
	"lastName" varchar(1024) NOT NULL,
	"title" varchar(255) NOT NULL,
	"organization" varchar(255),
	"email" varchar(1024) NOT NULL UNIQUE,
	"status" varchar(255) NOT NULL,
	"metadata" jsonb DEFAULT '{}',
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"deleted_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_userId_users_id_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "icp_docs" ADD CONSTRAINT "icp_docs_campaignId_campaigns_id_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "lead_docs" ADD CONSTRAINT "lead_docs_campaignId_campaigns_id_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_campaignId_campaigns_id_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE;