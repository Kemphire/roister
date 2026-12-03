import type { AppType } from "@server/app";
import { hc } from "hono/client";
import { config } from "./config";

export const api = hc<AppType>(config.apiUrl, {
	fetch: (input: RequestInfo | URL, init?: RequestInit) =>
		fetch(input, {
			...init,
			credentials: "include",
		}),
}).api;
