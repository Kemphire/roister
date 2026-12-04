import { sValidator } from "@hono/standard-validator";
import { Hono } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";
import { env } from "../../config";
import { loginReqSchema, refreshReqSchema, signupReqSchema } from "./dto";
import { REFRESH_PATH, requireAuth } from "./middleware";
import { login, logout, refresh, signup } from "./service";

const app = new Hono()
	.post("/signup", sValidator("json", signupReqSchema), async (c) => {
		const body = await c.req.valid("json");
		const { accessToken, refreshToken } = await signup(body);
		setCookie(c, "refresh-token", refreshToken, {
			httpOnly: true,
			sameSite: "Lax",
			secure: !env.debug,
			path: REFRESH_PATH,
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
			path: REFRESH_PATH,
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
			path: REFRESH_PATH,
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
	.post("/logout", requireAuth, async (c) => {
		const user = c.get("user");
		await logout(user.id);
		// Paths must match how the cookies were set above.
		deleteCookie(c, "refresh-token", { path: REFRESH_PATH });
		deleteCookie(c, "access-token", { path: "/" });
		return c.body(null, 204);
	})
	.post("/me", requireAuth, async (c) => {
		const user = c.get("user");
		return c.json(user, 200);
	});

export default app;
