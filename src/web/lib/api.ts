import type { AppType } from "@server/app";
import { hc } from "hono/client";
import { config } from "./config";

export class ApiError extends Error {
	status: number;
	code: string;

	constructor(status: number, code: string, message: string) {
		super(message);
		this.name = "ApiError";
		this.status = status;
		this.code = code;
	}
}

export async function throwIfNotOk(
	res: Response,
	fallback: string,
): Promise<void> {
	if (res.ok) return;
	let message = fallback;
	let code = `HTTP_${res.status}`;
	try {
		const data = (await res.json()) as {
			error?: { code?: string; message?: string };
		};
		if (data.error?.message) message = data.error.message;
		if (data.error?.code) code = data.error.code;
	} catch {
		// keep fallback message
	}
	throw new ApiError(res.status, code, message);
}

/**
 * On 401 the access token is expired or invalid: POST /auth/refresh once to
 * rotate both cookies, then re-issue the original request exactly once. If the
 * refresh fails, send the user to /login. Concurrent 401s share a single
 * refresh because the refresh token is single-use (rotated on every call).
 */
let refreshInflight: Promise<Response> | undefined;

function refreshCookies(): Promise<Response> {
	refreshInflight ??= fetch(config.refreshPath, {
		method: "POST",
		credentials: "include",
	}).finally(() => {
		refreshInflight = undefined;
	});
	return refreshInflight;
}

async function send(
	input: RequestInfo | URL,
	init: RequestInit | undefined,
	allowRefresh: boolean,
): Promise<Response> {
	const res = await fetch(input, { ...init, credentials: "include" });
	if (res.status !== 401 || !allowRefresh) {
		return res;
	}
	if (!(await refreshCookies()).ok) {
		// Refresh failed (expired/invalid refresh token): hard-redirect to login.
		// Full navigation also resets the module-level session cache on reload.
		// Skip the redirect on auth pages — navigating to the page we're already
		// on would reload it and loop forever.
		if (
			window.location.pathname !== "/login" &&
			window.location.pathname !== "/signup"
		) {
			window.location.assign("/login");
		}
		return res;
	}
	// Fresh cookies are stored; the retried request cannot refresh again.
	return send(input, init, false);
}

export const api = hc<AppType>(config.apiUrl, {
	fetch: (input: RequestInfo | URL, init?: RequestInit) =>
		send(input, init, true),
}).api;
