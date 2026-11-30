import { and, desc, eq, sql, getTableColumns } from "drizzle-orm"
import { db, type DbExecutor, type DbTransaction } from "~/db/client"
import { getShopId } from "~/db/shop.server"
import {
  orderItems,
  orders,
  payments,
  products,
  tables,
  type Order,
  type OrderItem,
  type Payment,
} from "~/db/schema"
import { DomainError } from "~/lib/errors"
import { dhakaToday } from "~/lib/dates"
import { isCheckViolation } from "~/lib/pg-errors"
import { formatCustomerLabel } from "~/lib/money"

export type OrderType = "TABLE" | "COUNTER" | "PARCEL"
export type OrderStatus = "OPEN" | "COMPLETED" | "CANCELLED"
export type PaymentStatus = "UNPAID" | "PARTIALLY_PAID" | "PAID"

export type OrderRow = Order & { due: string }

const orderWithDue = {
  ...getTableColumns(orders),
  due: sql<string>`${orders.totalAmount} - ${orders.paidAmount}`.mapWith(
    String,
  ),
}

export type OrderWithDetails = OrderRow & {
  tableName: string | null
  items: OrderItem[]
  payments: Payment[]
}

/**
 * Recomputes subtotal / resolved discount / total from the current item
 * lines. Totals are always derived from items, so they can never drift.
 * Must run inside the caller's transaction, after the order row is locked.
 */
async function recalcOrderTotals(tx: DbTransaction, orderId: number) {
  const discountExpr = sql`CASE
    WHEN orders.discount_type = 'FIXED' THEN LEAST(orders.discount_value, t.sub)
    WHEN orders.discount_type = 'PERCENT' THEN LEAST(ROUND(t.sub * orders.discount_value / 100, 2), t.sub)
    ELSE 0 END`
  try {
    await tx.execute(sql`
      UPDATE orders SET
        subtotal = t.sub,
        discount_amount = ${discountExpr},
        total_amount = t.sub - ${discountExpr},
        updated_at = now()
      FROM (SELECT COALESCE(SUM(line_total), 0) AS sub FROM order_items WHERE order_id = ${orderId}) t
      WHERE orders.id = ${orderId}
    `)
  } catch (err) {
    if (isCheckViolation(err, "orders_paid_valid")) {
      throw new DomainError(
        "PAYMENT_WOULD_EXCEED",
        "Collected amount would exceed the new total.",
      )
    }
    throw err
  }
}

async function lockOpenOrder(
  tx: DbTransaction,
  orderId: number,
): Promise<Order> {
  const rows = await tx
    .select()
    .from(orders)
    .where(eq(orders.id, orderId))
    .for("update")
  const order = rows[0]
  if (!order) throw new DomainError("ORDER_NOT_FOUND")
  if (order.status !== "OPEN") throw new DomainError("ORDER_NOT_OPEN")
  return order
}

export async function createOrder(input: {
  orderType: OrderType
  tableId?: number
}): Promise<OrderWithDetails> {
  const shopId = await getShopId()
  const today = dhakaToday()

  if (input.orderType === "TABLE") {
    if (!input.tableId) throw new DomainError("TABLE_NOT_FOUND")
    const tableRows = await db
      .select()
      .from(tables)
      .where(and(eq(tables.id, input.tableId), eq(tables.isActive, true)))
    if (tableRows.length === 0) throw new DomainError("TABLE_NOT_FOUND")
  }

  return db.transaction(async (tx) => {
    const seqRows = await tx.execute(sql`
      INSERT INTO order_sequences (shop_id, seq_date, last_seq)
      VALUES (${shopId}, ${today}, 1)
      ON CONFLICT (shop_id, seq_date)
      DO UPDATE SET last_seq = order_sequences.last_seq + 1
      RETURNING last_seq
    `)
    const seq = Number(
      (seqRows.rows[0] as { last_seq: number | string }).last_seq,
    )

    const inserted = await tx
      .insert(orders)
      .values({
        shopId,
        orderDate: today,
        orderSeq: seq,
        customerLabel: formatCustomerLabel(seq),
        orderType: input.orderType,
        tableId: input.orderType === "TABLE" ? input.tableId! : null,
      })
      .returning()

    return reloadOrder(tx, inserted[0].id)
  })
}

export async function addItem(input: {
  orderId: number
  productId: number
  qty: number
}): Promise<OrderWithDetails> {
  return db.transaction(async (tx) => {
    await lockOpenOrder(tx, input.orderId)

    const productRows = await tx
      .select()
      .from(products)
      .where(and(eq(products.id, input.productId), eq(products.isActive, true)))
    const product = productRows[0]
    if (!product) throw new DomainError("PRODUCT_NOT_FOUND")

    try {
      await tx
        .insert(orderItems)
        .values({
          orderId: input.orderId,
          productId: product.id,
          productName: product.name,
          unitPrice: product.price,
          qty: input.qty,
          // params are untyped to Postgres - cast so `numeric * int` resolves
          lineTotal: sql`${product.price}::numeric * ${input.qty}::int`,
        })
        .onConflictDoUpdate({
          target: [orderItems.orderId, orderItems.productId],
          set: {
            qty: sql`${orderItems.qty} + ${input.qty}::int`,
            lineTotal: sql`${orderItems.unitPrice} * (${orderItems.qty} + ${input.qty}::int)`,
            updatedAt: sql`now()`,
          },
        })
    } catch (err) {
      if (isCheckViolation(err, "order_items_qty_positive")) {
        throw new DomainError("INVALID_QTY")
      }
      throw err
    }

    await recalcOrderTotals(tx, input.orderId)

    return reloadOrder(tx, input.orderId)
  })
}

export async function updateQty(input: {
  orderId: number
  itemId: number
  qty: number
}): Promise<OrderWithDetails> {
  return db.transaction(async (tx) => {
    await lockOpenOrder(tx, input.orderId)

    const updated = await tx
      .update(orderItems)
      .set({
        qty: input.qty,
        lineTotal: sql`${orderItems.unitPrice} * ${input.qty}::int`,
        updatedAt: sql`now()`,
      })
      .where(
        and(
          eq(orderItems.id, input.itemId),
          eq(orderItems.orderId, input.orderId),
        ),
      )
      .returning({ id: orderItems.id })
    if (updated.length === 0) throw new DomainError("ITEM_NOT_FOUND")

    await recalcOrderTotals(tx, input.orderId)

    return reloadOrder(tx, input.orderId)
  })
}

export async function removeItem(input: {
  orderId: number
  itemId: number
}): Promise<OrderWithDetails> {
  return db.transaction(async (tx) => {
    await lockOpenOrder(tx, input.orderId)

    const deleted = await tx
      .delete(orderItems)
      .where(
        and(
          eq(orderItems.id, input.itemId),
          eq(orderItems.orderId, input.orderId),
        ),
      )
      .returning({ id: orderItems.id })
    if (deleted.length === 0) throw new DomainError("ITEM_NOT_FOUND")

    await recalcOrderTotals(tx, input.orderId)

    return reloadOrder(tx, input.orderId)
  })
}

export async function setDiscount(input: {
  orderId: number
  discountType: "FIXED" | "PERCENT" | null
  discountValue: string | null
}): Promise<OrderWithDetails> {
  return db.transaction(async (tx) => {
    await lockOpenOrder(tx, input.orderId)

    await tx
      .update(orders)
      .set({
        discountType: input.discountType,
        discountValue: input.discountValue,
        updatedAt: sql`now()`,
      })
      .where(eq(orders.id, input.orderId))

    await recalcOrderTotals(tx, input.orderId)

    return reloadOrder(tx, input.orderId)
  })
}

export async function checkoutOrder(
  orderId: number,
): Promise<OrderWithDetails> {
  const updated = await db
    .update(orders)
    .set({
      status: "COMPLETED",
      completedAt: sql`now()`,
      updatedAt: sql`now()`,
    })
    .where(and(eq(orders.id, orderId), eq(orders.status, "OPEN")))
    .returning()
  if (updated.length === 0) throw new DomainError("ORDER_NOT_OPEN")
  return getOrder(orderId)
}

export async function cancelOrder(orderId: number): Promise<OrderWithDetails> {
  const updated = await db
    .update(orders)
    .set({
      status: "CANCELLED",
      cancelledAt: sql`now()`,
      updatedAt: sql`now()`,
    })
    .where(and(eq(orders.id, orderId), sql`${orders.status} <> 'CANCELLED'`))
    .returning()
  if (updated.length === 0) throw new DomainError("ORDER_CANCELLED")
  return getOrder(orderId)
}

async function loadDetails(
  exec: DbExecutor,
  row: OrderRow,
): Promise<OrderWithDetails> {
  const [items, paymentRows, tableRows] = await Promise.all([
    exec
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, row.id))
      .orderBy(orderItems.id),
    exec
      .select()
      .from(payments)
      .where(eq(payments.orderId, row.id))
      .orderBy(payments.paidAt),
    row.tableId
      ? exec
          .select({ name: tables.name })
          .from(tables)
          .where(eq(tables.id, row.tableId))
      : Promise.resolve([] as { name: string }[]),
  ])
  return {
    ...row,
    tableName: tableRows[0]?.name ?? null,
    items,
    payments: paymentRows,
  }
}

/** Re-select the order (with SQL-computed due) inside the same executor. */
async function reloadOrder(
  exec: DbExecutor,
  orderId: number,
): Promise<OrderWithDetails> {
  const rows = await exec
    .select(orderWithDue)
    .from(orders)
    .where(eq(orders.id, orderId))
  return loadDetails(exec, rows[0])
}

export async function getOrder(orderId: number): Promise<OrderWithDetails> {
  const rows = await db
    .select(orderWithDue)
    .from(orders)
    .where(eq(orders.id, orderId))
  const row = rows[0]
  if (!row) throw new DomainError("ORDER_NOT_FOUND")
  return loadDetails(db, row)
}

export type OrderSummary = OrderRow & { tableName: string | null }

export async function listOpenOrdersByTable(
  tableId: number,
): Promise<OrderSummary[]> {
  return db
    .select({ ...orderWithDue, tableName: tables.name })
    .from(orders)
    .leftJoin(tables, eq(orders.tableId, tables.id))
    .where(and(eq(orders.tableId, tableId), eq(orders.status, "OPEN")))
    .orderBy(desc(orders.id))
}

export async function listOrdersByDay(input: {
  day: string
  status?: OrderStatus
  orderType?: OrderType
}): Promise<OrderSummary[]> {
  const conditions = [
    eq(orders.shopId, await getShopId()),
    eq(orders.orderDate, input.day),
  ]
  if (input.status) conditions.push(eq(orders.status, input.status))
  if (input.orderType) conditions.push(eq(orders.orderType, input.orderType))
  return db
    .select({ ...orderWithDue, tableName: tables.name })
    .from(orders)
    .leftJoin(tables, eq(orders.tableId, tables.id))
    .where(and(...conditions))
    .orderBy(desc(orders.id))
}

export async function listOutstandingOrders(): Promise<OrderSummary[]> {
  return db
    .select({ ...orderWithDue, tableName: tables.name })
    .from(orders)
    .leftJoin(tables, eq(orders.tableId, tables.id))
    .where(
      and(
        eq(orders.status, "COMPLETED"),
        sql`${orders.paymentStatus} <> 'PAID'`,
      ),
    )
    .orderBy(desc(orders.orderDate), desc(orders.id))
}

export async function listActiveOrders(): Promise<OrderSummary[]> {
  return db
    .select({ ...orderWithDue, tableName: tables.name })
    .from(orders)
    .leftJoin(tables, eq(orders.tableId, tables.id))
    .where(eq(orders.status, "OPEN"))
    .orderBy(desc(orders.id))
}
