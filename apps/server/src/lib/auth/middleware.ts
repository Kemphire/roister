import { getCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { errors } from "jose";
import { UnauthorizedError } from "../../error.js";
import { logger } from "../../logger.js";
import { verifyAndExtractJwt } from "./utils.js";

type Variables = {
	user: {
		name: string;
		email: string;
		id: string;
	};
};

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
			return c.redirect("/auth/refresh", 307);
		}
		logger.warn({ err, path: c.req.path }, "access token verification failed");
		throw err;
	}

	await next();
});
