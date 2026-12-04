import type { DBExecutor } from "@db";
import {
	type RefreshToken,
	type RefreshTokenInput,
	refreshTokens,
	type User,
	type UserInput,
	usersTable,
} from "@db/schema/user";
import { and, eq, isNull } from "drizzle-orm";

export async function createUser(
	input: UserInput,
	ex: DBExecutor,
): Promise<User> {
	const [user] = await ex.insert(usersTable).values(input).returning();
	return user;
}

export async function createRefreshToken(
	input: RefreshTokenInput,
	ex: DBExecutor,
): Promise<RefreshToken> {
	const [token] = await ex.insert(refreshTokens).values(input).returning();
	return token;
}

export async function fetchUser(
	email: string,
	ex: DBExecutor,
): Promise<User | undefined> {
	const [user] = await ex
		.select()
		.from(usersTable)
		.where(eq(usersTable.email, email))
		.limit(1);
	return user;
}

export async function fetchUserById(
	id: string,
	ex: DBExecutor,
): Promise<User | undefined> {
	const [user] = await ex
		.select()
		.from(usersTable)
		.where(eq(usersTable.id, id))
		.limit(1);
	return user;
}

export async function revokeUserRefreshTokens(
	userId: string,
	ex: DBExecutor,
): Promise<void> {
	await ex
		.update(refreshTokens)
		.set({ revokedAt: new Date() })
		.where(
			and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)),
		);
}

export async function fetchRefreshToken(
	hashedToken: string,
	ex: DBExecutor,
): Promise<RefreshToken | undefined> {
	const [token] = await ex
		.select()
		.from(refreshTokens)
		.where(eq(refreshTokens.value, hashedToken))
		.limit(1);
	return token;
}
