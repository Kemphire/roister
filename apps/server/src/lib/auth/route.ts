import { sValidator } from "@hono/standard-validator";
import { Hono } from "hono";
import { setCookie } from "hono/cookie";
import { env } from "../../config.js";
import { loginReqSchema, refreshReqSchema, signupReqSchema } from "./dto.js";
import { requireAuth } from "./middleware.js";
import { login, refresh, signup } from "./service.js";

const app = new Hono()
	.post("/signup", sValidator("json", signupReqSchema), async (c) => {
		const body = await c.req.valid("json");
		const { accessToken, refreshToken } = await signup(body);
		setCookie(c, "refresh-token", refreshToken, {
			httpOnly: true,
			sameSite: "Lax",
			secure: !env.debug,
			path: "/auth/refresh",
			maxAge: env.refreshTokenExpiry * 60 * 60,
		});
		setCookie(c, "access-token", accessToken, {
			httpOnly: true,
			sameSite: "Lax",
			secure: !env.debug,
			path: "/",
			maxAge: env.accessTokenExpiry * 60,
		});
		return c.body(null, 204);
	})
	.post("/login", sValidator("json", loginReqSchema), async (c) => {
		const body = await c.req.valid("json");
		const { accessToken, refreshToken } = await login(body);
		setCookie(c, "refresh-token", refreshToken, {
			httpOnly: true,
			sameSite: "Lax",
			secure: !env.debug,
			path: "/auth/refresh",
			maxAge: env.refreshTokenExpiry * 60 * 60,
		});
		setCookie(c, "access-token", accessToken, {
			httpOnly: true,
			sameSite: "Lax",
			secure: !env.debug,
			path: "/",
			maxAge: env.accessTokenExpiry * 60,
		});
		return c.body(null, 204);
	})
	.post("/refresh", sValidator("cookie", refreshReqSchema), async (c) => {
		const body = await c.req.valid("cookie");
		const { accessToken, refreshToken } = await refresh(body);
		setCookie(c, "refresh-token", refreshToken, {
			httpOnly: true,
			sameSite: "Lax",
			secure: !env.debug,
			path: "/auth/refresh",
			maxAge: env.refreshTokenExpiry * 60 * 60,
		});
		setCookie(c, "access-token", accessToken, {
			httpOnly: true,
			sameSite: "Lax",
			secure: !env.debug,
			path: "/",
			maxAge: env.accessTokenExpiry * 60,
		});
		return c.body(null, 204);
	})
	.post("/me", requireAuth, async (c) => {
		const user = c.get("user");
		return c.json(user, 200);
	});

export default app;
