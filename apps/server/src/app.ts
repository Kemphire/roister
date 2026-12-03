import { Hono } from "hono";
import { cors } from "hono/cors";
import { pinoLogger } from "hono-pino";
import { env } from "./config.js";
import { handleError } from "./error.js";
import authRouter from "./lib/auth/route.js";
import campaignRouter from "./lib/campaign/route.js";
import { publishHello } from "./lib/queue/index.js";
import { logger } from "./logger.js";

export const app = new Hono().basePath("/api");

app.use(
	pinoLogger({
		pino: logger,
		http: {
			onResLevel: (c) => {
				const status = c.res.status;
				if (status >= 500) return "error";
				if (status >= 400) return "warn";
				return "info";
			},
		},
	}),
);

app.use(
	cors({
		origin: [env.webUrl],
		credentials: true,
		allowHeaders: ["Content-Type", "Authorization"],
		allowMethods: ["GET", "POST", "OPTIONS"],
	}),
);

app
	.get("/hello", async (c) => {
		const messageId = await publishHello(
			`Hello at ${new Date().toISOString()}`,
		);
		return c.json({ message: "Hello", messageId });
	})
	.route("/auth", authRouter)
	.route("/campaigns", campaignRouter);

app.onError(handleError);

export type AppType = typeof app;
