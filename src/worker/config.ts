import { config } from "dotenv";
import * as v from "valibot";

config({ path: ".env.local" });

const envConfig = v.object({
	// Number of leads per batch/message.
	leadBatchSize: v.pipe(
		v.optional(v.string(), "120"),
		v.transform(Number),
		v.number(),
		v.integer(),
		v.minValue(1, "lead batch size must be at least 1"),
	),
	// Decision-model (gemini-decision-1) free-tier limits: 50k TPM / 200 RPM.
	fitCheckTpmLimit: v.pipe(
		v.optional(v.string(), "50000"),
		v.transform(Number),
		v.number(),
		v.integer(),
		v.minValue(1, "fit check TPM limit must be at least 1"),
	),
	fitCheckRpmLimit: v.pipe(
		v.optional(v.string(), "200"),
		v.transform(Number),
		v.number(),
		v.integer(),
		v.minValue(1, "fit check RPM limit must be at least 1"),
	),
});

export const env = v.parse(envConfig, {
	leadBatchSize: process.env.LEAD_BATCH_SIZE,
	fitCheckTpmLimit: process.env.FIT_CHECK_TPM_LIMIT,
	fitCheckRpmLimit: process.env.FIT_CHECK_RPM_LIMIT,
});
