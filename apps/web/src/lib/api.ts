import type { AppType } from "@roister/server/src/app.js";
import { hc } from "hono/client";
import { config } from "./config";

export const api = hc<AppType>(config.apiUrl, {
	fetch: (input: RequestInfo | URL, init?: RequestInit) =>
		fetch(input, {
			...init,
			credentials: "include",
		}),
}).api;
