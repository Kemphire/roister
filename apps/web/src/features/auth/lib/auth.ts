import type {
	LoginInput,
	SignupInput,
} from "@roister/server/src/lib/auth/dto.js";
import { api } from "@/lib/api";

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

async function throwIfNotOk(res: Response, fallback: string): Promise<void> {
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

export async function login(input: LoginInput): Promise<void> {
	const res = await api.auth.login.$post({ json: input });
	await throwIfNotOk(res, "Login failed");
}

export async function signup(input: SignupInput): Promise<void> {
	const res = await api.auth.signup.$post({ json: input });
	await throwIfNotOk(res, "Signup failed");
}
