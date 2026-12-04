import type { AppType } from "@server/app";
import { hc } from "hono/client";
import { config } from "./config";

/**
 * When an access token expires, the server responds 307 -> REFRESH_PATH. The
 * browser follows it (method + body preserved), the refresh endpoint rotates
 * both cookies and answers 204, and we re-issue the original request exactly
 * once. If the refresh itself fails, send the user to /login.
 */
async function send(
	input: RequestInfo | URL,
	init: RequestInit | undefined,
	isRetry: boolean,
): Promise<Response> {
	const res = await fetch(input, { ...init, credentials: "include" });

	// A redirect chain that ends on the refresh endpoint means the access token
	// was expired and the refresh just ran.
	const endedOnRefresh =
		res.redirected && new URL(res.url).pathname === config.refreshPath;
	if (!endedOnRefresh) {
		return res;
	}

	if (res.ok) {
		if (isRetry) {
			// Cannot happen: the retried request carries a fresh access token.
			return res;
		}
		// Refresh succeeded: fresh cookies are stored. Re-issue the original request.
		return send(input, init, true);
	}

	// Refresh failed (expired/invalid refresh token): hard-redirect to login.
	// Full navigation also resets the module-level session cache on reload.
	window.location.assign("/login");
	return res;
}

export const api = hc<AppType>(config.apiUrl, {
	fetch: (input: RequestInfo | URL, init?: RequestInit) =>
		send(input, init, false),
}).api;
