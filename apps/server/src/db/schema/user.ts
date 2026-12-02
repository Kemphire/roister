import { uuid } from "drizzle-orm/cockroach-core";
import { pgTable, text, timestamp, varchar } from "drizzle-orm/pg-core";

export const usersTable = pgTable("users", {
	id: uuid().primaryKey().defaultRandom(),
	name: varchar({ length: 255 }).notNull(),
	email: varchar({ length: 255 }).notNull().unique(),
	password: text().notNull(),
});

export const refreshTokens = pgTable("refresh_tokens", {
	id: uuid().primaryKey().defaultRandom(),
	user_id: uuid().references(() => usersTable.id, { onDelete: "cascade" }),
	value: text().notNull(),
	createdAt: timestamp().notNull().defaultNow(),
	expireAt: timestamp().notNull(),
	revokedAt: timestamp()
});

export type User = typeof usersTable.$inferSelect;
export type UserInput = typeof usersTable.$inferInsert;

export type RefreshToken = typeof refreshTokens.$inferSelect;
export type RefreshTokenInput = typeof refreshTokens.$inferInsert;
