import { eq } from "drizzle-orm";
import type { DBExecutor } from "../../db/index.js";
import {
	refreshTokens,
	usersTable,
	type RefreshToken,
	type RefreshTokenInput,
	type User,
	type UserInput,
} from "../../db/schema/user.js";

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

