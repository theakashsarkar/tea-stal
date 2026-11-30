import { drizzle } from "drizzle-orm/node-postgres"
import * as schema from "./schema"

export const db = drizzle(process.env.DATABASE_URL!, { schema })

export type Db = typeof db
export type DbTransaction = Parameters<Parameters<Db["transaction"]>[0]>[0]
/** Anything that can run reads: the db or an open transaction. */
export type DbExecutor = Pick<Db, "select">
