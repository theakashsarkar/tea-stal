import { and, eq } from "drizzle-orm"
import { db } from "~/db/client"
import { getShopId } from "~/db/shop.server"
import { tables, type StallTable } from "~/db/schema"
import { DomainError } from "~/lib/errors"

export async function getTable(tableId: number): Promise<StallTable> {
  const shopId = await getShopId()
  const rows = await db
    .select()
    .from(tables)
    .where(and(eq(tables.id, tableId), eq(tables.shopId, shopId)))
  if (rows.length === 0) throw new DomainError("TABLE_NOT_FOUND")
  return rows[0]
}
