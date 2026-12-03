import { Hono } from "hono";
import { pinoLogger } from "hono-pino";
import { handleError } from "./error";
import authRouter from "./lib/auth/route";
import campaignRouter from "./lib/campaign/route";
import { logger } from "./logger";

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

const routes = app
	.route("/auth", authRouter)
	.route("/campaigns", campaignRouter);

app.onError(handleError);

export type AppType = typeof routes;
