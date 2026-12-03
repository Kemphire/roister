import { serve } from "@hono/node-server";
import { app } from "./app.js";
import { env } from "./config.js";
import { logger } from "./logger.js";

if (env.debug) {
	serve(
		{
			fetch: app.fetch,
			port: env.port,
		},
		(info) => {
			logger.info(`Server is running on http://localhost:${info.port}`);
		},
	);
}

export default app
