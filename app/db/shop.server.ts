import { db } from "./client"
import { shops } from "./schema"

export async function getShopId(): Promise<number> {
  const rows = await db.select({ id: shops.id }).from(shops).limit(1)
  if (rows.length === 0) {
    throw new Error("No shop seeded. Run `npm run db:seed` first.")
  }
  return rows[0].id
}
