import { env } from "@server/config";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

// Fluid Compute suspends instances between invocations, so idle pool clients
// would otherwise outlive their server-side sockets and be handed out dead on
// the next invocation (the queue consumers run minutes apart). attachDatabasePool
// keeps the function alive long enough for idle clients to close before
// suspension, and the timeouts make a stuck acquire fail fast instead of
// hanging until the function's maxDuration.
const pool = new Pool({
	max: 5,
	connectionString: env.dbUrl,
	idleTimeoutMillis: 5_000,
	connectionTimeoutMillis: 10_000,
	statement_timeout: 60_000,
});

attachDatabasePool(pool);

export const db = drizzle({ client: pool });

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type DBExecutor = typeof db | Transaction;
