import * as v from "valibot";

const webConfig = v.object({
	apiUrl: v.optional(
		v.pipe(v.string(), v.minLength(1)),
		"/",
	),
});

export const config = v.parse(webConfig, {
	apiUrl: import.meta.env.VITE_API_URL,
});
