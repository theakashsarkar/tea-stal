import { and, asc, eq, sql } from "drizzle-orm"
import { db } from "~/db/client"
import { getShopId } from "~/db/shop.server"
import { categories, products, type Category, type Product } from "~/db/schema"
import { DomainError } from "~/lib/errors"
import { isUniqueViolation } from "~/lib/pg-errors"
import { parseAmount } from "~/lib/money"

export type CatalogCategory = {
  id: number
  name: string
  products: Product[]
}

/** Active categories with their active products - the order picker catalog. */
export async function activeCatalog(): Promise<CatalogCategory[]> {
  const shopId = await getShopId()
  const cats = await db
    .select()
    .from(categories)
    .where(and(eq(categories.shopId, shopId), eq(categories.isActive, true)))
    .orderBy(asc(categories.sortOrder), asc(categories.id))
  const prods = await db
    .select()
    .from(products)
    .where(and(eq(products.shopId, shopId), eq(products.isActive, true)))
    .orderBy(asc(products.sortOrder), asc(products.id))

  return cats.map((c) => ({
    id: c.id,
    name: c.name,
    products: prods.filter((p) => p.categoryId === c.id),
  }))
}

export type ManagedCategory = Category & { products: Product[] }

/** All categories (incl. inactive) with all their products - management screen. */
export async function managedCatalog(): Promise<ManagedCategory[]> {
  const shopId = await getShopId()
  const cats = await db
    .select()
    .from(categories)
    .where(eq(categories.shopId, shopId))
    .orderBy(asc(categories.sortOrder), asc(categories.id))
  const prods = await db
    .select()
    .from(products)
    .where(eq(products.shopId, shopId))
    .orderBy(asc(products.sortOrder), asc(products.id))

  return cats.map((c) => ({
    ...c,
    products: prods.filter((p) => p.categoryId === c.id),
  }))
}

function mapDbError(err: unknown, fallbackCode: string): never {
  if (isUniqueViolation(err)) {
    throw new DomainError("DUPLICATE_NAME")
  }
  throw err instanceof DomainError
    ? err
    : new DomainError(fallbackCode, String(err))
}

export async function createCategory(input: { name: string }) {
  const shopId = await getShopId()
  try {
    const [row] = await db
      .insert(categories)
      .values({ shopId, name: input.name })
      .returning()
    return row
  } catch (err) {
    mapDbError(err, "CATEGORY_CREATE_FAILED")
  }
}

export async function createProduct(input: {
  categoryId: number
  name: string
  price: string
}) {
  const shopId = await getShopId()
  const price = parseAmount(input.price)
  if (price === null) throw new DomainError("INVALID_AMOUNT")
  const owner = await db
    .select({ id: categories.id })
    .from(categories)
    .where(
      and(eq(categories.id, input.categoryId), eq(categories.shopId, shopId)),
    )
  if (owner.length === 0) throw new DomainError("CATEGORY_NOT_FOUND")
  try {
    const [row] = await db
      .insert(products)
      .values({ shopId, categoryId: input.categoryId, name: input.name, price })
      .returning()
    return row
  } catch (err) {
    mapDbError(err, "PRODUCT_CREATE_FAILED")
  }
}

export async function updateProduct(input: {
  productId: number
  name?: string
  price?: string
}) {
  const shopId = await getShopId()
  const price = input.price !== undefined ? parseAmount(input.price) : undefined
  if (price === null) throw new DomainError("INVALID_AMOUNT")
  try {
    const [row] = await db
      .update(products)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(price !== undefined ? { price } : {}),
        updatedAt: sql`now()`,
      })
      .where(and(eq(products.id, input.productId), eq(products.shopId, shopId)))
      .returning()
    if (!row) throw new DomainError("PRODUCT_NOT_FOUND")
    return row
  } catch (err) {
    if (err instanceof DomainError) throw err
    mapDbError(err, "PRODUCT_UPDATE_FAILED")
  }
}

export async function toggleProduct(input: { productId: number }) {
  const shopId = await getShopId()
  const [row] = await db
    .update(products)
    .set({ isActive: sql`NOT ${products.isActive}`, updatedAt: sql`now()` })
    .where(and(eq(products.id, input.productId), eq(products.shopId, shopId)))
    .returning()
  if (!row) throw new DomainError("PRODUCT_NOT_FOUND")
  return row
}

export async function toggleCategory(input: { categoryId: number }) {
  const shopId = await getShopId()
  const [row] = await db
    .update(categories)
    .set({ isActive: sql`NOT ${categories.isActive}` })
    .where(
      and(eq(categories.id, input.categoryId), eq(categories.shopId, shopId)),
    )
    .returning()
  if (!row) throw new DomainError("CATEGORY_NOT_FOUND")
  return row
}
