import "dotenv/config";
import * as v from "valibot";

const envSchema = v.object({
	databaseUrl: v.pipe(
		v.string("DATABASE_URL is required"),
		v.nonEmpty("DATABASE_URL must not be empty"),
	),
});

export const env = v.parse(envSchema, {
	databaseUrl: process.env.DATABASE_URL,
});
