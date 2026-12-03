import { api } from "@/lib/api";

export type SessionUser = {
	id: string;
	name: string;
	email: string;
};

let cached: SessionUser | null | undefined;
let inflight: Promise<SessionUser | null> | undefined;

async function fetchMe(): Promise<Response> {
	return api.auth.me.$post();
}

async function parseUser(res: Response): Promise<SessionUser | null> {
	try {
		const user = (await res.json()) as SessionUser;
		cached = user;
		return user;
	} catch {
		cached = null;
		return null;
	}
}

async function loadSession(): Promise<SessionUser | null> {
	let res: Response;
	try {
		res = await fetchMe();
	} catch {
		return null;
	}

	// Rotation happened server-side (307 to /auth/refresh): fresh cookies are
	// stored, so re-issue the original request once to get the user.
	if (res.status === 204) {
		try {
			res = await fetchMe();
		} catch {
			cached = null;
			return null;
		}
	}

	if (!res.ok) {
		cached = null;
		return null;
	}

	return parseUser(res);
}

export function getSession(): Promise<SessionUser | null> {
	if (cached !== undefined) {
		return Promise.resolve(cached);
	}
	if (!inflight) {
		inflight = loadSession().finally(() => {
			inflight = undefined;
		});
	}
	return inflight;
}

export function invalidateSession(): void {
	cached = undefined;
}
