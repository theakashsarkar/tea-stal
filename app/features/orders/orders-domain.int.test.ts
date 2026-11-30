import { beforeEach, describe, expect, it } from "vitest"
import {
  addItem,
  cancelOrder,
  checkoutOrder,
  createOrder,
  getOrder,
  listOpenOrdersByTable,
  removeItem,
  setDiscount,
  updateQty,
} from "./orders.server"
import {
  recordPayment,
  listPaymentsForDay,
} from "~/features/payments/payments.server"
import { dhakaToday } from "~/lib/dates"
import {
  resetDb,
  setupShop,
  type ShopFixture,
} from "../../../tests/integration/helpers"
import { db } from "~/db/client"
import { orderSequences, orders } from "~/db/schema"
import { eq } from "drizzle-orm"

let fixture: ShopFixture

beforeEach(async () => {
  await resetDb()
  fixture = await setupShop()
})

describe("createOrder", () => {
  it("assigns consecutive daily sequence numbers and labels", async () => {
    const o1 = await createOrder({
      orderType: "TABLE",
      tableId: fixture.table1.id,
    })
    const o2 = await createOrder({ orderType: "COUNTER" })
    const o3 = await createOrder({ orderType: "PARCEL" })

    expect(o1.orderSeq).toBe(1)
    expect(o2.orderSeq).toBe(2)
    expect(o3.orderSeq).toBe(3)
    expect(o1.customerLabel).toBe("Customer #001")
    expect(o2.customerLabel).toBe("Customer #002")
    expect(o3.customerLabel).toBe("Customer #003")
  })

  it("assigns distinct sequence numbers under concurrency", async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        createOrder({ orderType: "TABLE", tableId: fixture.table1.id }),
      ),
    )
    const seqs = results.map((o) => o.orderSeq).sort((a, b) => a - b)
    expect(seqs).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })

  it("resets the sequence on a new day", async () => {
    const first = await createOrder({ orderType: "COUNTER" })
    const today = dhakaToday()
    // Simulate the day rolling over: today's order was "yesterday's" and the
    // sequence row belongs to the previous day.
    await db.delete(orders).where(eq(orders.id, first.id))
    await db
      .update(orderSequences)
      .set({ seqDate: "2020-01-01" })
      .where(eq(orderSequences.seqDate, today))

    const o = await createOrder({ orderType: "COUNTER" })
    expect(o.orderSeq).toBe(1)
  })

  it("rejects unknown or inactive tables", async () => {
    await expect(
      createOrder({ orderType: "TABLE", tableId: 9999 }),
    ).rejects.toMatchObject({
      code: "TABLE_NOT_FOUND",
    })
  })

  it("keeps orders on the same table independent", async () => {
    const a = await createOrder({
      orderType: "TABLE",
      tableId: fixture.table1.id,
    })
    const b = await createOrder({
      orderType: "TABLE",
      tableId: fixture.table1.id,
    })

    await addItem({ orderId: a.id, productId: fixture.cha.id, qty: 2 })

    const [aAfter, bAfter, open] = await Promise.all([
      getOrder(a.id),
      getOrder(b.id),
      listOpenOrdersByTable(fixture.table1.id),
    ])

    expect(aAfter.totalAmount).toBe("20.00")
    expect(bAfter.totalAmount).toBe("0.00")
    expect(bAfter.items).toHaveLength(0)
    expect(open).toHaveLength(2)
  })
})

describe("items", () => {
  it("adds items and recalculates totals", async () => {
    const o = await createOrder({ orderType: "COUNTER" })
    await addItem({ orderId: o.id, productId: fixture.cha.id, qty: 2 })
    const after = await addItem({
      orderId: o.id,
      productId: fixture.biscuit.id,
      qty: 1,
    })

    expect(after.subtotal).toBe("25.00")
    expect(after.totalAmount).toBe("25.00")
    expect(after.items).toHaveLength(2)
  })

  it("merges repeated additions of the same product", async () => {
    const o = await createOrder({ orderType: "COUNTER" })
    await addItem({ orderId: o.id, productId: fixture.cha.id, qty: 1 })
    const after = await addItem({
      orderId: o.id,
      productId: fixture.cha.id,
      qty: 2,
    })

    expect(after.items).toHaveLength(1)
    expect(after.items[0].qty).toBe(3)
    expect(after.items[0].lineTotal).toBe("30.00")
    expect(after.totalAmount).toBe("30.00")
  })

  it("updates quantity and recomputes line total", async () => {
    const o = await createOrder({ orderType: "COUNTER" })
    const withItem = await addItem({
      orderId: o.id,
      productId: fixture.cake.id,
      qty: 1,
    })
    const after = await updateQty({
      orderId: o.id,
      itemId: withItem.items[0].id,
      qty: 3,
    })
    expect(after.items[0].qty).toBe(3)
    expect(after.items[0].lineTotal).toBe("60.00")
    expect(after.totalAmount).toBe("60.00")
  })

  it("removes an item", async () => {
    const o = await createOrder({ orderType: "COUNTER" })
    await addItem({ orderId: o.id, productId: fixture.cha.id, qty: 1 })
    await addItem({ orderId: o.id, productId: fixture.biscuit.id, qty: 2 })
    const before = await getOrder(o.id)
    const after = await removeItem({
      orderId: o.id,
      itemId: before.items[0].id,
    })

    expect(after.items).toHaveLength(1)
    expect(after.totalAmount).toBe("10.00")
  })

  it("rejects item mutations on closed orders", async () => {
    const o = await createOrder({ orderType: "COUNTER" })
    await addItem({ orderId: o.id, productId: fixture.cha.id, qty: 1 })
    await checkoutOrder(o.id)

    await expect(
      addItem({ orderId: o.id, productId: fixture.cha.id, qty: 1 }),
    ).rejects.toMatchObject({ code: "ORDER_NOT_OPEN" })
  })

  it("rejects unknown products", async () => {
    const o = await createOrder({ orderType: "COUNTER" })
    await expect(
      addItem({ orderId: o.id, productId: 9999, qty: 1 }),
    ).rejects.toMatchObject({ code: "PRODUCT_NOT_FOUND" })
  })
})

describe("discounts", () => {
  it("caps a fixed discount at the subtotal", async () => {
    const o = await createOrder({ orderType: "COUNTER" })
    await addItem({ orderId: o.id, productId: fixture.cha.id, qty: 2 }) // 20.00

    const after = await setDiscount({
      orderId: o.id,
      discountType: "FIXED",
      discountValue: "50.00",
    })
    expect(after.discountAmount).toBe("20.00")
    expect(after.totalAmount).toBe("0.00")
  })

  it("resolves a percentage discount with half-up rounding", async () => {
    const o = await createOrder({ orderType: "COUNTER" })
    await addItem({ orderId: o.id, productId: fixture.cake.id, qty: 1 }) // 20.00
    await addItem({ orderId: o.id, productId: fixture.biscuit.id, qty: 1 }) // 5.00

    const after = await setDiscount({
      orderId: o.id,
      discountType: "PERCENT",
      discountValue: "10.00",
    })
    expect(after.discountAmount).toBe("2.50") // 25 * 10% = 2.5
    expect(after.totalAmount).toBe("22.50")
  })

  it("clears the discount", async () => {
    const o = await createOrder({ orderType: "COUNTER" })
    await addItem({ orderId: o.id, productId: fixture.cha.id, qty: 2 })
    await setDiscount({
      orderId: o.id,
      discountType: "FIXED",
      discountValue: "5.00",
    })
    const after = await setDiscount({
      orderId: o.id,
      discountType: null,
      discountValue: null,
    })
    expect(after.discountAmount).toBe("0.00")
    expect(after.totalAmount).toBe("20.00")
  })
})

describe("payments", () => {
  it("records partial then full payment", async () => {
    const o = await createOrder({ orderType: "COUNTER" })
    await addItem({ orderId: o.id, productId: fixture.cha.id, qty: 3 }) // 30.00

    const p1 = await recordPayment({
      orderId: o.id,
      amount: "10.00",
      method: "CASH",
    })
    expect(p1.order.paidAmount).toBe("10.00")
    expect(p1.order.paymentStatus).toBe("PARTIALLY_PAID")

    const p2 = await recordPayment({
      orderId: o.id,
      amount: "20.00",
      method: "BKASH",
    })
    expect(p2.order.paidAmount).toBe("30.00")
    expect(p2.order.paymentStatus).toBe("PAID")
  })

  it("rejects overpayment", async () => {
    const o = await createOrder({ orderType: "COUNTER" })
    await addItem({ orderId: o.id, productId: fixture.cha.id, qty: 1 }) // 10.00

    await expect(
      recordPayment({ orderId: o.id, amount: "15.00", method: "CASH" }),
    ).rejects.toMatchObject({ code: "OVERPAYMENT" })
  })

  it("rejects payment on cancelled orders", async () => {
    const o = await createOrder({ orderType: "COUNTER" })
    await addItem({ orderId: o.id, productId: fixture.cha.id, qty: 1 })
    await cancelOrder(o.id)

    await expect(
      recordPayment({ orderId: o.id, amount: "10.00", method: "CASH" }),
    ).rejects.toMatchObject({ code: "ORDER_CANCELLED" })
  })

  it("is idempotent on repeated client nonces", async () => {
    const o = await createOrder({ orderType: "COUNTER" })
    await addItem({ orderId: o.id, productId: fixture.cha.id, qty: 1 }) // 10.00

    const nonce = "test-nonce-123"
    const first = await recordPayment({
      orderId: o.id,
      amount: "10.00",
      method: "CASH",
      clientNonce: nonce,
    })
    const second = await recordPayment({
      orderId: o.id,
      amount: "10.00",
      method: "CASH",
      clientNonce: nonce,
    })

    expect(second.payment.id).toBe(first.payment.id)
    const after = await getOrder(o.id)
    expect(after.paidAmount).toBe("10.00")
    expect(after.payments).toHaveLength(1)
  })

  it("rejects payments that would exceed a shrunken total", async () => {
    const o = await createOrder({ orderType: "COUNTER" })
    await addItem({ orderId: o.id, productId: fixture.cha.id, qty: 2 }) // 20.00
    await recordPayment({ orderId: o.id, amount: "15.00", method: "CASH" })

    // Removing an item would drop the total to 10.00, below the 15.00 paid.
    const fresh = await getOrder(o.id)
    await expect(
      removeItem({ orderId: o.id, itemId: fresh.items[0].id }),
    ).rejects.toMatchObject({ code: "PAYMENT_WOULD_EXCEED" })

    // State is unchanged (transaction rolled back).
    const unchanged = await getOrder(o.id)
    expect(unchanged.totalAmount).toBe("20.00")
    expect(unchanged.paidAmount).toBe("15.00")
    expect(unchanged.items).toHaveLength(1)
  })
})

describe("checkout & cancel", () => {
  it("checkouts, blocks double checkout, and still accepts due payments", async () => {
    const o = await createOrder({ orderType: "COUNTER" })
    await addItem({ orderId: o.id, productId: fixture.cha.id, qty: 1 }) // 10.00

    const done = await checkoutOrder(o.id)
    expect(done.status).toBe("COMPLETED")
    expect(done.completedAt).not.toBeNull()

    await expect(checkoutOrder(o.id)).rejects.toMatchObject({
      code: "ORDER_NOT_OPEN",
    })

    const p = await recordPayment({
      orderId: o.id,
      amount: "10.00",
      method: "CASH",
    })
    expect(p.order.paymentStatus).toBe("PAID")
  })

  it("completes with due when allowed", async () => {
    const o = await createOrder({ orderType: "COUNTER" })
    await addItem({ orderId: o.id, productId: fixture.cake.id, qty: 1 }) // 20.00
    await recordPayment({ orderId: o.id, amount: "5.00", method: "CASH" })

    const done = await checkoutOrder(o.id)
    expect(done.status).toBe("COMPLETED")
    expect(done.paymentStatus).toBe("PARTIALLY_PAID")
    expect(done.due).toBe("15.00")
  })

  it("cancels and keeps payments in the ledger", async () => {
    const o = await createOrder({ orderType: "COUNTER" })
    await addItem({ orderId: o.id, productId: fixture.cha.id, qty: 2 }) // 20.00
    await recordPayment({ orderId: o.id, amount: "10.00", method: "CASH" })

    const cancelled = await cancelOrder(o.id)
    expect(cancelled.status).toBe("CANCELLED")
    expect(cancelled.paidAmount).toBe("10.00")
    expect(cancelled.payments).toHaveLength(1)

    await expect(cancelOrder(o.id)).rejects.toMatchObject({
      code: "ORDER_CANCELLED",
    })

    // Cancelled payments are excluded from the day's collections.
    const day = dhakaToday()
    const collections = await listPaymentsForDay(day)
    expect(collections).toHaveLength(0)
  })
})
