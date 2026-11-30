import { sql } from "drizzle-orm"
import { db } from "~/db/client"
import {
  categories,
  products,
  shops,
  tables,
  type Product,
  type StallTable,
} from "~/db/schema"

export async function resetDb() {
  await db.execute(sql`
    TRUNCATE order_items, payments, orders, order_sequences, expenses,
             products, categories, tables, shops
    RESTART IDENTITY CASCADE
  `)
}

export type ShopFixture = {
  shopId: number
  table1: StallTable
  table2: StallTable
  cha: Product
  biscuit: Product
  cake: Product
}

export async function setupShop(): Promise<ShopFixture> {
  const [shop] = await db
    .insert(shops)
    .values({ name: "Test Shop" })
    .returning()
  const [cat] = await db
    .insert(categories)
    .values({ shopId: shop.id, name: "Tea" })
    .returning()
  const [table1, table2] = await db
    .insert(tables)
    .values([
      { shopId: shop.id, name: "Table 01", sortOrder: 1 },
      { shopId: shop.id, name: "Table 02", sortOrder: 2 },
    ])
    .returning()
  const [cha, biscuit, cake] = await db
    .insert(products)
    .values([
      { shopId: shop.id, categoryId: cat.id, name: "Cha", price: "10.00" },
      { shopId: shop.id, categoryId: cat.id, name: "Biscuit", price: "5.00" },
      { shopId: shop.id, categoryId: cat.id, name: "Cake", price: "20.00" },
    ])
    .returning()
  return { shopId: shop.id, table1, table2, cha, biscuit, cake }
}
