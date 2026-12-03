import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { env } from "./config.js";
import { logger } from "./logger.js";

export class AppError extends Error {
	readonly status: ContentfulStatusCode;
	readonly code: string;
	readonly details?: unknown;

	constructor(
		status: ContentfulStatusCode,
		code: string,
		message: string,
		details?: unknown,
		cause?: unknown,
	) {
		super(message, cause !== undefined ? { cause } : undefined);
		this.name = this.constructor.name;
		this.status = status;
		this.code = code;
		this.details = details;
	}
}

export class BadRequestError extends AppError {
	constructor(message = "Bad request", details?: unknown, cause?: unknown) {
		super(400, "BAD_REQUEST", message, details, cause);
	}
}

export class UnauthorizedError extends AppError {
	constructor(message = "Unauthorized", details?: unknown, cause?: unknown) {
		super(401, "UNAUTHORIZED", message, details, cause);
	}
}

export class ForbiddenError extends AppError {
	constructor(message = "Forbidden", details?: unknown, cause?: unknown) {
		super(403, "FORBIDDEN", message, details, cause);
	}
}

export class NotFoundError extends AppError {
	constructor(message = "Not found", details?: unknown, cause?: unknown) {
		super(404, "NOT_FOUND", message, details, cause);
	}
}

export class ConflictError extends AppError {
	constructor(message = "Conflict", details?: unknown, cause?: unknown) {
		super(409, "CONFLICT", message, details, cause);
	}
}

export class UnprocessableError extends AppError {
	constructor(
		message = "Unprocessable entity",
		details?: unknown,
		cause?: unknown,
	) {
		super(422, "UNPROCESSABLE_ENTITY", message, details, cause);
	}
}

export class InternalError extends AppError {
	constructor(
		message = "Internal server error",
		details?: unknown,
		cause?: unknown,
	) {
		super(500, "INTERNAL_ERROR", message, details, cause);
	}
}

function isHonoHttpException(
	err: unknown,
): err is { status: number; message: string } {
	return (
		typeof err === "object" &&
		err !== null &&
		"status" in err &&
		typeof (err as { status: unknown }).status === "number"
	);
}

export function handleError(err: Error, c: Context) {
	const method = c.req.method;
	const path = c.req.path;

	if (err instanceof AppError) {
		if (err.status >= 500) {
			// 5xx: visible in production (error level). Pass the raw Error
			// object so pino's err serializer keeps the full stack + cause.
			logger.error({
				err,
				code: err.code,
				status: err.status,
				method,
				path,
			});
		} else {
			// 4xx: client errors, debug only (warn is below the prod threshold).
			logger.warn({ err, code: err.code, status: err.status, method, path });
		}
		const exposeDetails = env.debug || err.status < 500;
		return c.json(
			{
				error: {
					code: err.code,
					message: exposeDetails ? err.message : "Internal server error",
					...(err.details !== undefined && exposeDetails
						? { details: err.details }
						: {}),
				},
			},
			err.status,
		);
	}

	if (isHonoHttpException(err)) {
		const status = err.status as ContentfulStatusCode;
		if (status >= 500) {
			logger.error({ err, status, method, path });
		} else {
			logger.warn({ err, status, method, path });
		}
		const exposeMessage = env.debug || status < 500;
		return c.json(
			{
				error: {
					code: `HTTP_${status}`,
					message: exposeMessage ? err.message : "Internal server error",
				},
			},
			status,
		);
	}

	// Unknown errors: always error level so they show in production,
	// with the full stack trace and cause chain preserved.
	logger.error({ err, method, path });
	return c.json(
		{
			error: {
				code: "INTERNAL_ERROR",
				message: "Internal server error",
			},
		},
		500,
	);
}
