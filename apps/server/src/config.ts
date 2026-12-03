import * as v from "valibot";
import "dotenv/config";

const envConfig = v.object({
	port: v.pipe(
		v.optional(v.string(), "3000"),
		v.transform(Number),
		v.integer(),
	),
	webUrl: v.pipe(v.optional(v.string(), "http://localhost:3000"), v.url()),
	dbUrl: v.pipe(v.string(), v.nonEmpty()),
	jwtSecret: v.pipe(v.string(), v.nonEmpty()),
	accessTokenExpiry: v.pipe(
		v.string(),
		v.transform(Number),
		v.number(),
		v.integer(),
		v.minValue(1, "duration must be atleast 1"),
	),
	refreshTokenExpiry: v.pipe(
		v.string(),
		v.transform(Number),
		v.number(),
		v.integer(),
		v.minValue(1, "duration must be atleast 1"),
	),
	debug: v.pipe(
		v.optional(v.string(), "false"),
		v.transform((s) => s.toLowerCase() === "true" || s === "1"),
		v.boolean(),
	),
});

export const env = v.parse(envConfig, {
	port: process.env.PORT,
	webUrl: process.env.WEB_URL,
	dbUrl: process.env.DATABASE_URL,
	jwtSecret: process.env.JWT_SECRET,
	accessTokenExpiry: process.env.ACCESS_TOKEN_EXPIRY,
	refreshTokenExpiry: process.env.REFRESH_TOKEN_EXPIRY,
	debug: process.env.DEBUG,
});
