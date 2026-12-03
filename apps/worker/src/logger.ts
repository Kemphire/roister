import pino from "pino";

const debugVal = process.env.DEBUG?.toLowerCase();
export const isDebug = debugVal === "true" || debugVal === "1";

// Production shows only error/fatal, debug shows everything.
const level = process.env.LOG_LEVEL ?? (isDebug ? "debug" : "error");

export const logger = pino({
	level,
	serializers: {
		err: pino.stdSerializers.err,
	},
	...(isDebug
		? {
				transport: {
					target: "pino-pretty",
					options: {
						colorize: true,
						translateTime: "SYS:standard",
						ignore: "pid,hostname",
					},
				},
			}
		: {}),
});
