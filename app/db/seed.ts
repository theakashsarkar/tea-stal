import { sql } from "drizzle-orm"
import { db } from "./client"
import { categories, products, shops, tables } from "./schema"

const STARTER_MENU: { category: string; products: [string, string][] }[] = [
  {
    category: "Tea",
    products: [
      ["Cha", "10.00"],
      ["Malai Cha", "20.00"],
      ["Lal Cha", "10.00"],
      ["Tonic Cha", "15.00"],
      ["Lemon Tea", "15.00"],
      ["Milk Tea", "15.00"],
    ],
  },
  {
    category: "Coffee & Drinks",
    products: [
      ["Coffee", "25.00"],
      ["Cold Coffee", "40.00"],
      ["Lemon Water", "10.00"],
      ["Cold Drinks", "15.00"],
      ["Borhani", "20.00"],
    ],
  },
  {
    category: "Snacks",
    products: [
      ["Singara", "10.00"],
      ["Somucha", "12.00"],
      ["Puri", "10.00"],
      ["Biscuit", "5.00"],
      ["Cake", "15.00"],
      ["Chanachur", "10.00"],
      ["Banana", "10.00"],
    ],
  },
]

async function seed() {
  await db.transaction(async (tx) => {
    const existingShop = await tx.select().from(shops).limit(1)
    let shopId: number
    if (existingShop.length > 0) {
      shopId = existingShop[0].id
      console.log(`Shop exists (id ${shopId}), seeding menu only.`)
    } else {
      const inserted = await tx
        .insert(shops)
        .values({ name: "Tea Stall" })
        .returning()
      shopId = inserted[0].id
      console.log(`Created shop id ${shopId}.`)
    }

    const existingTables = await tx.select().from(tables)
    if (existingTables.length === 0) {
      await tx.insert(tables).values(
        Array.from({ length: 5 }, (_, i) => ({
          shopId,
          name: `Table ${String(i + 1).padStart(2, "0")}`,
          sortOrder: i + 1,
        })),
      )
      console.log("Created 5 tables.")
    } else {
      console.log("Tables already exist, skipping.")
    }

    let categoryOrder = 0
    for (const group of STARTER_MENU) {
      const existingCategory = await tx
        .select()
        .from(categories)
        .where(sql`${categories.name} = ${group.category}`)
      let categoryId: number
      if (existingCategory.length > 0) {
        categoryId = existingCategory[0].id
      } else {
        const insertedCategory = await tx
          .insert(categories)
          .values({ shopId, name: group.category, sortOrder: categoryOrder })
          .returning()
        categoryId = insertedCategory[0].id
        categoryOrder += 1
      }

      let productOrder = 0
      for (const [name, price] of group.products) {
        const existingProduct = await tx
          .select()
          .from(products)
          .where(sql`${products.name} = ${name}`)
        if (existingProduct.length === 0) {
          await tx
            .insert(products)
            .values({
              shopId,
              categoryId,
              name,
              price,
              sortOrder: productOrder,
            })
        }
        productOrder += 1
      }
    }
    console.log("Menu seeded.")
  })
}

seed()
  .then(() => {
    console.log("Seed complete.")
    process.exit(0)
  })
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
