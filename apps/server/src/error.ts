import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

export class AppError extends Error {
	readonly status: ContentfulStatusCode;
	readonly code: string;
	readonly details?: unknown;

	constructor(
		status: ContentfulStatusCode,
		code: string,
		message: string,
		details?: unknown,
	) {
		super(message);
		this.name = this.constructor.name;
		this.status = status;
		this.code = code;
		this.details = details;
	}
}

export class BadRequestError extends AppError {
	constructor(message = "Bad request", details?: unknown) {
		super(400, "BAD_REQUEST", message, details);
	}
}

export class UnauthorizedError extends AppError {
	constructor(message = "Unauthorized", details?: unknown) {
		super(401, "UNAUTHORIZED", message, details);
	}
}

export class ForbiddenError extends AppError {
	constructor(message = "Forbidden", details?: unknown) {
		super(403, "FORBIDDEN", message, details);
	}
}

export class NotFoundError extends AppError {
	constructor(message = "Not found", details?: unknown) {
		super(404, "NOT_FOUND", message, details);
	}
}

export class ConflictError extends AppError {
	constructor(message = "Conflict", details?: unknown) {
		super(409, "CONFLICT", message, details);
	}
}

export class UnprocessableError extends AppError {
	constructor(message = "Unprocessable entity", details?: unknown) {
		super(422, "UNPROCESSABLE_ENTITY", message, details);
	}
}

export class InternalError extends AppError {
	constructor(message = "Internal server error", details?: unknown) {
		super(500, "INTERNAL_ERROR", message, details);
	}
}

function isHonoHttpException(err: unknown): err is { status: number; message: string } {
	return (
		typeof err === "object" &&
		err !== null &&
		"status" in err &&
		typeof (err as { status: unknown }).status === "number"
	);
}

export function handleError(err: Error, c: Context) {
	if (err instanceof AppError) {
		return c.json(
			{
				error: {
					code: err.code,
					message: err.message,
					...(err.details !== undefined ? { details: err.details } : {}),
				},
			},
			err.status,
		);
	}

	if (isHonoHttpException(err)) {
		const status = err.status as ContentfulStatusCode;
		return c.json(
			{
				error: {
					code: `HTTP_${status}`,
					message: err.message,
				},
			},
			status,
		);
	}

	console.error(err);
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

