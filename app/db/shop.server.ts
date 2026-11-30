import { db } from "./client"
import { shops } from "./schema"
import { isPgError } from "~/lib/pg-errors"

export async function getShopId(): Promise<number> {
  let rows: { id: number }[]
  try {
    rows = await db.select({ id: shops.id }).from(shops).limit(1)
  } catch (err) {
    // 42P01 = relation does not exist -> migrations were never applied
    // to the database DATABASE_URL points at.
    if (isPgError(err, "42P01")) {
      throw new Error(
        "Database schema is not initialized (tables missing). Apply migrations against the exact DATABASE_URL the app uses: `DATABASE_URL=<url> npm run db:migrate`.",
      )
    }
    throw err
  }
  if (rows.length === 0) {
    throw new Error("No shop seeded. Run `npm run db:seed` first.")
  }
  return rows[0].id
}
