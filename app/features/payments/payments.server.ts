import { and, eq, inArray, sql } from "drizzle-orm"
import { db, type DbExecutor } from "~/db/client"
import { orders, payments, type Payment } from "~/db/schema"
import { dhakaToday } from "~/lib/dates"
import { DomainError } from "~/lib/errors"
import { isUniqueViolation } from "~/lib/pg-errors"

export type PaymentMethod = "CASH" | "BKASH" | "NAGAD" | "OTHER"

export type PaymentResult = {
  order: { id: number; paidAmount: string; paymentStatus: string }
  payment: Payment
}

export async function recordPayment(input: {
  orderId: number
  amount: string
  method: PaymentMethod
  reference?: string | null
  clientNonce?: string | null
}): Promise<PaymentResult> {
  const today = dhakaToday()

  return db.transaction(async (tx) => {
    const locked = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, input.orderId))
      .for("update")
    const order = locked[0]
    if (!order) throw new DomainError("ORDER_NOT_FOUND")
    if (order.status === "CANCELLED") throw new DomainError("ORDER_CANCELLED")

    // Idempotency fast path: the exact same submission (double-tap, network
    // retry) returns the already-recorded payment instead of re-charging.
    if (input.clientNonce) {
      const existing = await tx
        .select()
        .from(payments)
        .where(
          and(
            eq(payments.orderId, input.orderId),
            eq(payments.clientNonce, input.clientNonce),
          ),
        )
      if (existing.length > 0) {
        return {
          order: await getOrderAfterPayment(tx, input.orderId),
          payment: existing[0],
        }
      }
    }

    const paid = Number(order.paidAmount)
    const total = Number(order.totalAmount)
    const amount = Number(input.amount)
    if (paid + amount > total) throw new DomainError("OVERPAYMENT")

    let payment: Payment
    try {
      const inserted = await tx
        .insert(payments)
        .values({
          orderId: input.orderId,
          amount: input.amount,
          method: input.method,
          reference: input.reference ?? null,
          clientNonce: input.clientNonce ?? null,
          paidOn: today,
        })
        .returning()
      payment = inserted[0]
    } catch (err) {
      // Concurrency backstop: two racing submissions with the same nonce -
      // the loser hits the partial unique index and returns the winner's row.
      if (isUniqueViolation(err, "payments_nonce_key") && input.clientNonce) {
        const existing = await tx
          .select()
          .from(payments)
          .where(
            and(
              eq(payments.orderId, input.orderId),
              eq(payments.clientNonce, input.clientNonce),
            ),
          )
        if (existing.length === 0) throw err
        return {
          order: await getOrderAfterPayment(tx, input.orderId),
          payment: existing[0],
        }
      }
      throw err
    }

    await tx.execute(sql`
      UPDATE orders SET
        paid_amount = paid_amount + ${input.amount},
        payment_status = CASE
          WHEN paid_amount + ${input.amount} >= total_amount THEN 'PAID'
          WHEN paid_amount + ${input.amount} > 0 THEN 'PARTIALLY_PAID'
          ELSE 'UNPAID' END,
        updated_at = now()
      WHERE id = ${input.orderId} AND status IN ('OPEN', 'COMPLETED')
    `)

    return { order: await getOrderAfterPayment(tx, input.orderId), payment }
  })
}

async function getOrderAfterPayment(
  exec: DbExecutor,
  orderId: number,
): Promise<PaymentResult["order"]> {
  const rows = await exec
    .select({
      id: orders.id,
      paidAmount: orders.paidAmount,
      paymentStatus: orders.paymentStatus,
    })
    .from(orders)
    .where(eq(orders.id, orderId))
  if (rows.length === 0) throw new DomainError("ORDER_NOT_FOUND")
  return rows[0]
}

/** Payments made on a given Dhaka day, excluding cancelled orders' payments. */
export async function listPaymentsForDay(day: string): Promise<Payment[]> {
  return db
    .select()
    .from(payments)
    .where(
      and(
        eq(payments.paidOn, day),
        inArray(
          payments.orderId,
          db
            .select({ id: orders.id })
            .from(orders)
            .where(sql`${orders.status} <> 'CANCELLED'`),
        ),
      ),
    )
    .orderBy(payments.paidAt)
}
