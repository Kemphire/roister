import { getCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { errors } from "jose";
import { UnauthorizedError } from "../../error";
import { logger } from "../../logger";
import { verifyAndExtractJwt } from "./utils";

type Variables = {
	user: {
		name: string;
		email: string;
		id: string;
	};
};

// The Hono app is mounted under /api (basePath("/api")), so the refresh route
// lives at /api/auth/refresh on the Next.js origin. The refresh-token cookie is
// scoped to this exact path.
export const REFRESH_PATH = "/api/auth/refresh";

export const requireAuth = createMiddleware<{
	Variables: Variables;
}>(async (c, next) => {
	const accessToken = getCookie(c, "access-token");
	if (!accessToken) {
		throw new UnauthorizedError("access-token is required");
	}
	try {
		const claim = await verifyAndExtractJwt(accessToken);
		c.set("user", {
			name: claim.name,
			email: claim.email,
			id: claim.sub,
		});
	} catch (err) {
		if (err instanceof errors.JWTExpired) {
			logger.debug({ err, path: c.req.path }, "access token expired");
			return c.redirect(REFRESH_PATH, 307);
		}
		logger.warn({ err, path: c.req.path }, "access token verification failed");
		throw err;
	}

	await next();
});
