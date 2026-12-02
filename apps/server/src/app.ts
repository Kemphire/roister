import { Hono } from "hono";
import { logger } from "hono/logger";
import { handleError } from "./error.js";
import authRouter from "./lib/auth/route.js";
import { cors } from "hono/cors";
import { env } from "./config.js";

export const app = new Hono()
	.use(logger())
	.use(
		cors({
			origin: [env.webUrl],
			credentials: true,
			allowHeaders: ["Content-Type", "Authorization"],
			allowMethods: ["GET", "POST", "OPTIONS"],
		}),
	)
	.get("/", (c) => {
		return c.text("Hello Hono!");
	})
	.route("/auth", authRouter);

app.onError(handleError);

export type AppType = typeof app;
