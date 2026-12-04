import type { LoginInput, SignupInput } from "@server/lib/auth/dto";
import { api, throwIfNotOk } from "@/lib/api";

export async function login(input: LoginInput): Promise<void> {
	const res = await api.auth.login.$post({ json: input });
	await throwIfNotOk(res, "Login failed");
}

export async function signup(input: SignupInput): Promise<void> {
	const res = await api.auth.signup.$post({ json: input });
	await throwIfNotOk(res, "Signup failed");
}

export async function logout(): Promise<void> {
	const res = await api.auth.logout.$post();
	await throwIfNotOk(res, "Logout failed");
}
