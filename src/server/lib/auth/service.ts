import { randomUUID } from "node:crypto";
import { db } from "@db";
import { env } from "../../config";
import { UnauthorizedError } from "../../error";
import type { LoginInput, RefreshInput, SignupInput } from "./dto";
import {
	createRefreshToken,
	createUser,
	fetchRefreshToken,
	fetchUser,
	fetchUserById,
	revokeUserRefreshTokens,
} from "./repo";
import {
	createAccessToken,
	hashPassword,
	hashToken,
	verifyPassword,
} from "./utils";

type AuthOutput = {
	refreshToken: string;
	accessToken: string;
};

export async function signup(input: SignupInput): Promise<AuthOutput> {
	const { user, rawRefreshToken } = await db.transaction(async (tx) => {
		const passwordHash = await hashPassword(input.password);
		const user = await createUser(
			{ name: input.name, email: input.email, password: passwordHash },
			tx,
		);
		const rawRefreshToken = randomUUID();
		const hashed = hashToken(rawRefreshToken);
		await createRefreshToken(
			{
				userId: user.id,
				value: hashed,
				expireAt: new Date(
					Date.now() + env.refreshTokenExpiry * 60 * 60 * 1000,
				),
			},
			tx,
		);
		return { user, rawRefreshToken };
	});
	const accessToken = await createAccessToken(user.id, user.email, user.name);
	return { accessToken, refreshToken: rawRefreshToken };
}

export async function login(input: LoginInput): Promise<AuthOutput> {
	const user = await fetchUser(input.email, db);
	if (!user) {
		throw new UnauthorizedError("Invalid credentials");
	}

	const valid = await verifyPassword(user.password, input.password);
	if (!valid) {
		throw new UnauthorizedError("Invalid credentials");
	}

	const rawRefreshToken = randomUUID();
	const hashed = hashToken(rawRefreshToken);
	await createRefreshToken(
		{
			userId: user.id,
			value: hashed,
			expireAt: new Date(Date.now() + env.refreshTokenExpiry * 60 * 60 * 1000),
		},
		db,
	);

	const accessToken = await createAccessToken(user.id, user.email, user.name);
	return { accessToken, refreshToken: rawRefreshToken };
}

export async function logout(userId: string): Promise<void> {
	await revokeUserRefreshTokens(userId, db);
}

export async function refresh(input: RefreshInput): Promise<AuthOutput> {
	const hashed = hashToken(input["refresh-token"]);
	const stored = await fetchRefreshToken(hashed, db);
	if (!stored) {
		throw new UnauthorizedError("Invalid refresh token");
	}

	if (stored.revokedAt) {
		throw new UnauthorizedError("Invalid refresh token");
	}

	if (stored.expireAt <= new Date()) {
		throw new UnauthorizedError("Refresh token expired, please login again");
	}

	const user = await fetchUserById(stored.userId!, db);
	if (!user) {
		throw new UnauthorizedError("Invalid refresh token");
	}

	const rawRefreshToken = randomUUID();
	await createRefreshToken(
		{
			userId: user.id,
			value: hashToken(rawRefreshToken),
			expireAt: new Date(Date.now() + env.refreshTokenExpiry * 60 * 60 * 1000),
		},
		db,
	);

	const accessToken = await createAccessToken(user.id, user.email, user.name);
	return { accessToken, refreshToken: rawRefreshToken };
}
