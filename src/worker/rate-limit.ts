import { FIT_CHECK_MODEL_ID } from "@ai/client";
import { db } from "@db";
import { rateLimitBuckets } from "@db/schema/rate-limit";
import { and, eq, gte, sql } from "drizzle-orm";

export type FitCheckRateLimits = { tpmLimit: number; rpmLimit: number };

// Global bucket keys, shared by every worker/campaign hitting the decision model.
const tpmKey = `fit-check:${FIT_CHECK_MODEL_ID}:tpm`;
const rpmKey = `fit-check:${FIT_CHECK_MODEL_ID}:rpm`;

// Thrown inside the transaction to roll back when another worker deducted
// between our refill read and the conditional deduct (see tryDeduct).
class RaceLost extends Error {}

const sleep = (ms: number) =>
	new Promise<void>((resolve) => setTimeout(resolve, ms));

// Lazy-refill update: tokens accrue at `rate` per second since updated_at,
// capped at `capacity`. Elapsed time is computed by the database
// (clock_timestamp() - updated_at) so app/DB clock skew never matters.
function refillSql(key: string, capacity: number, rate: number) {
	return sql`UPDATE rate_limit_buckets
SET tokens = LEAST(${capacity}::double precision, tokens + EXTRACT(EPOCH FROM (clock_timestamp() - updated_at)) * ${rate}::double precision),
    updated_at = clock_timestamp()
WHERE key = ${key}
RETURNING tokens`;
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Deduct `amount` only if the bucket still has room. The WHERE condition is
// re-evaluated against the latest committed row at statement execution time
// (READ COMMITTED row re-check), so concurrent workers can never double-spend
// or drive tokens negative.
async function tryDeduct(
	tx: Tx,
	key: string,
	amount: number,
): Promise<boolean> {
	const rows = await tx
		.update(rateLimitBuckets)
		.set({
			tokens: sql`${rateLimitBuckets.tokens} - ${amount}::double precision`,
		})
		.where(
			and(eq(rateLimitBuckets.key, key), gte(rateLimitBuckets.tokens, amount)),
		)
		.returning({ tokens: rateLimitBuckets.tokens });
	return rows.length > 0;
}

// Blocks (sleep + retry) until both the TPM and RPM buckets have room, then
// atomically deducts `estimatedTokens` from the TPM bucket and 1 from the RPM
// bucket. Throws on DB errors (caller's queue retry handles it).
export async function acquireFitCheckCapacity(input: {
	estimatedTokens: number;
	limits: FitCheckRateLimits;
}): Promise<void> {
	const { estimatedTokens, limits } = input;
	// Cap at capacity: an estimate above the limit (e.g. an unsplittable single
	// lead) would never be satisfiable and would loop forever.
	const tokens = Math.min(estimatedTokens, limits.tpmLimit);
	// Refill rates: a full bucket every 60 seconds.
	const tpmRate = limits.tpmLimit / 60;
	const rpmRate = limits.rpmLimit / 60;

	for (;;) {
		let waitMs: number;
		try {
			waitMs = await db.transaction(async (tx) => {
				// First use ever: seed both buckets full.
				await tx
					.insert(rateLimitBuckets)
					.values([
						{ key: tpmKey, tokens: limits.tpmLimit },
						{ key: rpmKey, tokens: limits.rpmLimit },
					])
					.onConflictDoNothing();

				// Refill both buckets (tpm first: consistent lock order across workers).
				const [tpmRow] = (
					await tx.execute<{ tokens: number }>(
						refillSql(tpmKey, limits.tpmLimit, tpmRate),
					)
				).rows;
				const [rpmRow] = (
					await tx.execute<{ tokens: number }>(
						refillSql(rpmKey, limits.rpmLimit, rpmRate),
					)
				).rows;

				const tpmDeficit = tokens - tpmRow.tokens;
				const rpmDeficit = 1 - rpmRow.tokens;

				// Both-or-nothing: deduct from both buckets in the same tx; a
				// conditional deduct that finds no room rolls everything back.
				if (tpmDeficit <= 0 && rpmDeficit <= 0) {
					if (
						(await tryDeduct(tx, tpmKey, tokens)) &&
						(await tryDeduct(tx, rpmKey, 1))
					) {
						return 0; // acquired
					}
					throw new RaceLost();
				}

				// Wait until the limiting bucket has room, then retry. The deficit
				// is bounded by the capacity, so this is at most ~60s per round.
				const deficit = Math.max(tpmDeficit, rpmDeficit);
				const rate = tpmDeficit >= rpmDeficit ? tpmRate : rpmRate;
				return Math.ceil((deficit / rate) * 1000) + 100;
			});
		} catch (error) {
			if (!(error instanceof RaceLost)) throw error;
			// Another worker took tokens between our refill read and deduct;
			// the transaction rolled back. Brief pause, then retry.
			waitMs = 50;
		}

		if (waitMs === 0) return;
		await sleep(waitMs);
	}
}
