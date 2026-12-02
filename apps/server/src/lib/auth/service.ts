import { randomUUID } from "node:crypto";
import { env } from "../../config.js";
import { db } from "../../db/index.js";
import { UnauthorizedError } from "../../error.js";
import type { LoginInput, RefreshInput, SignupInput } from "./dto.js";
import {
	createRefreshToken,
	createUser,
	fetchRefreshToken,
	fetchUser,
	fetchUserById,
} from "./repo.js";
import {
	createAccessToken,
	hashPassword,
	hashToken,
	verifyPassword,
} from "./utils.js";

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
				user_id: user.id,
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
			user_id: user.id,
			value: hashed,
			expireAt: new Date(Date.now() + env.refreshTokenExpiry * 60 * 60 * 1000),
		},
		db,
	);

	const accessToken = await createAccessToken(user.id, user.email, user.name);
	return { accessToken, refreshToken: rawRefreshToken };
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

	const user = await fetchUserById(stored.user_id!, db);
	if (!user) {
		throw new UnauthorizedError("Invalid refresh token");
	}

	const rawRefreshToken = randomUUID();
	await createRefreshToken(
		{
			user_id: user.id,
			value: hashToken(rawRefreshToken),
			expireAt: new Date(Date.now() + env.refreshTokenExpiry * 60 * 60 * 1000),
		},
		db,
	);

	const accessToken = await createAccessToken(user.id, user.email, user.name);
	return { accessToken, refreshToken: rawRefreshToken };
}
