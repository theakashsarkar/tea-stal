import { and, desc, eq, sql } from "drizzle-orm"
import { db } from "~/db/client"
import { getShopId } from "~/db/shop.server"
import { expenses, type Expense } from "~/db/schema"
import { DomainError } from "~/lib/errors"
import { parseAmount } from "~/lib/money"

export async function addExpense(input: {
  label: string
  amount: string
  expenseDate: string
}): Promise<Expense> {
  const shopId = await getShopId()
  const amount = parseAmount(input.amount)
  if (amount === null) throw new DomainError("INVALID_AMOUNT")
  const [row] = await db
    .insert(expenses)
    .values({
      shopId,
      label: input.label,
      amount,
      expenseDate: input.expenseDate,
    })
    .returning()
  return row
}

export async function deleteExpense(input: { expenseId: number }) {
  const shopId = await getShopId()
  const deleted = await db
    .delete(expenses)
    .where(and(eq(expenses.id, input.expenseId), eq(expenses.shopId, shopId)))
    .returning({ id: expenses.id })
  return deleted.length > 0
}

export async function listExpensesByDay(day: string): Promise<Expense[]> {
  const shopId = await getShopId()
  return db
    .select()
    .from(expenses)
    .where(and(eq(expenses.shopId, shopId), eq(expenses.expenseDate, day)))
    .orderBy(desc(expenses.id))
}

/** Recent distinct labels for quick-add chips. */
export async function recentExpenseLabels(limit = 6): Promise<string[]> {
  const shopId = await getShopId()
  const result = await db.execute(sql`
    SELECT label FROM (
      SELECT label, MAX(created_at) AS latest
      FROM expenses
      WHERE shop_id = ${shopId}
      GROUP BY label
    ) t
    ORDER BY latest DESC
    LIMIT ${limit}
  `)
  return (result.rows as { label: string }[]).map((r) => r.label)
}
