import { sql } from "drizzle-orm"
import { db } from "~/db/client"
import { getShopId } from "~/db/shop.server"

export type DaySummary = {
  sales: string
  received: string
  due: string
  expenses: string
  profit: string
}

export type TableOccupancy = {
  id: number
  name: string
  activeCount: number
  outstanding: string
}

/**
 * All numbers computed live from base tables ("as of now"):
 * - sales: orders created on `day`, cancelled excluded
 * - received: payments made on `day`, cancelled orders' payments excluded
 * - due: outstanding across ALL days (completed orders not fully paid)
 * - profit: received - expenses (estimated: no COGS, manual refunds off-ledger)
 */
export async function daySummary(day: string): Promise<DaySummary> {
  const shopId = await getShopId()
  const result = await db.execute(sql`
    SELECT
      (SELECT COALESCE(SUM(total_amount), 0)
        FROM orders
        WHERE shop_id = ${shopId} AND order_date = ${day} AND status <> 'CANCELLED'
      ) AS sales,
      (SELECT COALESCE(SUM(p.amount), 0)
        FROM payments p
        JOIN orders o ON p.order_id = o.id
        WHERE p.paid_on = ${day} AND o.status <> 'CANCELLED'
      ) AS received,
      (SELECT COALESCE(SUM(total_amount - paid_amount), 0)
        FROM orders
        WHERE shop_id = ${shopId} AND status = 'COMPLETED' AND payment_status <> 'PAID'
      ) AS due,
      (SELECT COALESCE(SUM(amount), 0)
        FROM expenses
        WHERE shop_id = ${shopId} AND expense_date = ${day}
      ) AS expenses
  `)
  const row = result.rows[0] as {
    sales: string
    received: string
    due: string
    expenses: string
  }
  return {
    sales: row.sales,
    received: row.received,
    due: row.due,
    expenses: row.expenses,
    profit: (Number(row.received) - Number(row.expenses)).toFixed(2),
  }
}

export async function tableOccupancy(): Promise<TableOccupancy[]> {
  const shopId = await getShopId()
  const result = await db.execute(sql`
    SELECT t.id, t.name,
           COUNT(o.id)::int AS active_count,
           COALESCE(SUM(o.total_amount - o.paid_amount), 0) AS outstanding
    FROM tables t
    LEFT JOIN orders o ON o.table_id = t.id AND o.status = 'OPEN'
    WHERE t.shop_id = ${shopId} AND t.is_active
    GROUP BY t.id, t.name, t.sort_order
    ORDER BY t.sort_order
  `)
  return result.rows as unknown as TableOccupancy[]
}

export type ProductSale = { productName: string; qty: number; amount: string }

export async function productSales(day: string): Promise<ProductSale[]> {
  const shopId = await getShopId()
  const result = await db.execute(sql`
    SELECT oi.product_name,
           SUM(oi.qty)::int AS qty,
           SUM(oi.line_total) AS amount
    FROM order_items oi
    JOIN orders o ON oi.order_id = o.id
    WHERE o.shop_id = ${shopId} AND o.order_date = ${day} AND o.status <> 'CANCELLED'
    GROUP BY oi.product_name
    ORDER BY SUM(oi.line_total) DESC
  `)
  return result.rows as unknown as ProductSale[]
}

export type TypeSale = { orderType: string; count: number; amount: string }

export async function salesByType(day: string): Promise<TypeSale[]> {
  const shopId = await getShopId()
  const result = await db.execute(sql`
    SELECT order_type,
           COUNT(*)::int AS count,
           COALESCE(SUM(total_amount), 0) AS amount
    FROM orders
    WHERE shop_id = ${shopId} AND order_date = ${day} AND status <> 'CANCELLED'
    GROUP BY order_type
  `)
  return result.rows as unknown as TypeSale[]
}
