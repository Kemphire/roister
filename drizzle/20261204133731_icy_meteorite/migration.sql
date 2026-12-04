CREATE TABLE "rate_limit_buckets" (
	"key" text PRIMARY KEY,
	"tokens" double precision NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
