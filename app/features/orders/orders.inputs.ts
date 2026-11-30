import { z } from "zod"
import { parseAmount } from "~/lib/money"
import { messageFor } from "~/lib/errors"

const amountField = z.string().transform((value, ctx) => {
  const parsed = parseAmount(value)
  if (parsed === null) {
    ctx.addIssue({ code: "custom", message: messageFor("INVALID_AMOUNT") })
    return z.NEVER
  }
  return parsed
})

export const addItemInput = z.object({
  productId: z.coerce.number().int().positive(),
  qty: z.coerce
    .number()
    .int()
    .min(1, messageFor("INVALID_QTY"))
    .max(999, messageFor("INVALID_QTY"))
    .default(1),
  nonce: z.string().optional(),
})

export const updateQtyInput = z.object({
  itemId: z.coerce.number().int().positive(),
  qty: z.coerce
    .number()
    .int()
    .min(1, messageFor("INVALID_QTY"))
    .max(999, messageFor("INVALID_QTY")),
})

export const removeItemInput = z.object({
  itemId: z.coerce.number().int().positive(),
})

export const setDiscountInput = z
  .object({
    type: z.enum(["FIXED", "PERCENT", "none"]),
    value: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type === "none") return
    const raw = data.value ?? ""
    if (data.type === "FIXED") {
      if (parseAmount(raw) === null) {
        ctx.addIssue({
          code: "custom",
          message: messageFor("INVALID_DISCOUNT"),
        })
      }
      return
    }
    // PERCENT: 0..100 with up to two decimals
    if (!/^\d{1,2}(\.\d{1,2})?$/.test(raw.trim()) || Number(raw) > 100) {
      ctx.addIssue({
        code: "custom",
        message: messageFor("INVALID_DISCOUNT"),
      })
    }
  })
  .transform((data) => {
    if (data.type === "none") {
      return { discountType: null, discountValue: null }
    }
    const value =
      data.type === "FIXED"
        ? parseAmount(data.value ?? "")
        : Number(data.value ?? "").toFixed(2)
    return { discountType: data.type, discountValue: value }
  })

export const payInput = z.object({
  amount: amountField,
  method: z.enum(["CASH", "BKASH", "NAGAD", "OTHER"]).default("CASH"),
  reference: z.string().trim().max(100).optional(),
  nonce: z.string().optional(),
})
