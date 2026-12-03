import { serve } from "@hono/node-server";
import { app } from "./app.js";
import { env } from "./config.js";
import { logger } from "./logger.js";

serve(
	{
		fetch: app.fetch,
		port: env.port,
	},
	(info) => {
		logger.info(`Server is running on http://localhost:${info.port}`);
	},
);
