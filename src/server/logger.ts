import pino from "pino";

const debugVal = process.env.DEBUG?.toLowerCase();
export const isDebug = debugVal === "true" || debugVal === "1";
// Next bundles the server; pino transports can't spawn worker threads there.
const transportable = process.env.NEXT_RUNTIME === undefined;

// Production shows only error/fatal, debug shows everything.
const level = process.env.LOG_LEVEL ?? (isDebug ? "debug" : "error");

export const logger = pino({
	level,
	serializers: {
		err: pino.stdSerializers.err,
	},
	...(isDebug && transportable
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
