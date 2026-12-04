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
});

export const env = v.parse(envConfig, {
	leadBatchSize: process.env.LEAD_BATCH_SIZE,
});
