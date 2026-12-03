import { send } from "@vercel/queue";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { env } from "./config.js";
import { handleError } from "./error.js";
import authRouter from "./lib/auth/route.js";
import campaignRouter from "./lib/campaign/route.js";

export const app = new Hono()
	.basePath("/api")
	.use(logger())
	.use(
		cors({
			origin: [env.webUrl],
			credentials: true,
			allowHeaders: ["Content-Type", "Authorization"],
			allowMethods: ["GET", "POST", "OPTIONS"],
		}),
	)
	.get("/hello", async (c) => {
		const { messageId } = await send("hello", "hello bro");
		return c.text(`The message id is ${messageId}`);
	})
	.route("/auth", authRouter)
	.route("/campaigns", campaignRouter);

app.onError(handleError);

export type AppType = typeof app;
