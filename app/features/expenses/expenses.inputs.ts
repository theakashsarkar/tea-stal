import { z } from "zod"
import { messageFor } from "~/lib/errors"

export const addExpenseInput = z.object({
  label: z.string().trim().min(1, "Please write what it was for.").max(100),
  amount: z.string().min(1, messageFor("INVALID_AMOUNT")),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
})

export const deleteExpenseInput = z.object({
  expenseId: z.coerce.number().int().positive(),
})
