import { drizzle } from "drizzle-orm/neon-serverless";
import { Pool } from "@neondatabase/serverless";
import { env } from "../config.js";

const pool = new Pool({
	max: 100,
	connectionString: env.dbUrl,
});

export const db = drizzle({ client: pool });

type Transaction = Parameters<
    Parameters<typeof db.transaction>[0]
>[0];

export type DBExecutor = typeof db | Transaction;
