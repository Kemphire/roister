import { doublePrecision, pgTable, text, timestamp } from "drizzle-orm/pg-core";

// Generic token-bucket state for Postgres-backed rate limiting. One row per
// bucket key; tokens refill lazily (see src/worker/rate-limit.ts).
export const rateLimitBuckets = pgTable("rate_limit_buckets", {
	key: text().primaryKey(),
	tokens: doublePrecision().notNull(),
	updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type RateLimitBucket = typeof rateLimitBuckets.$inferSelect;
export type NewRateLimitBucket = typeof rateLimitBuckets.$inferInsert;
