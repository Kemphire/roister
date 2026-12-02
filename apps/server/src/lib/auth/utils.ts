import { createHash } from "node:crypto";
import argon2 from "argon2";
import type { JWTPayload } from "jose";
import { errors, jwtVerify, SignJWT } from "jose";
import { env } from "../../config.js";
import { UnauthorizedError } from "../../error.js";

export async function hashPassword(input: string): Promise<string> {
	return await argon2.hash(input);
}

export function hashToken(input: string): string {
	return createHash("sha256").update(input).digest("base64");
}

export async function verifyPassword(
	hash: string,
	password: string,
): Promise<boolean> {
	try {
		return await argon2.verify(hash, password);
	} catch {
		return false;
	}
}

export async function createAccessToken(
	userId: string,
	email: string,
	name: string,
) {
	const secret = new TextEncoder().encode(env.jwtSecret);
	return new SignJWT({ sub: userId, email, name })
		.setProtectedHeader({ alg: "HS256" })
		.setIssuedAt()
		.setExpirationTime(`${env.accessTokenExpiry}m`)
		.sign(secret);
}

export async function createRefreshToken(token: string) {
	const secret = new TextEncoder().encode(env.jwtSecret);
	return new SignJWT({ token })
		.setProtectedHeader({ alg: "HS256" })
		.setIssuedAt()
		.setExpirationTime(`${env.accessTokenExpiry}m`)
		.sign(secret);
}

export type AccessTokenPayload = JWTPayload & {
	sub: string;
	email: string;
	name: string;
};

export async function verifyAndExtractJwt(
	token: string,
): Promise<AccessTokenPayload> {
	try {
		const secret = new TextEncoder().encode(env.jwtSecret);
		const { payload } = await jwtVerify<AccessTokenPayload>(token, secret);
		if (!payload.sub || !payload.email || !payload.name)
			throw new UnauthorizedError("Invalid token payload");
		return payload;
	} catch (err) {
		if (err instanceof errors.JWTExpired) {
			throw err;
		}
		throw new UnauthorizedError("Invalid token");
	}
}
