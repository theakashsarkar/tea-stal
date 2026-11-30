import { z } from "zod"
import { messageFor } from "~/lib/errors"

export const createCategoryInput = z.object({
  name: z.string().trim().min(1, "Name is required.").max(50),
})

export const createProductInput = z.object({
  categoryId: z.coerce.number().int().positive(),
  name: z.string().trim().min(1, "Name is required.").max(80),
  price: z.string().min(1, messageFor("INVALID_AMOUNT")),
})

export const updateProductInput = z.object({
  productId: z.coerce.number().int().positive(),
  name: z.string().trim().min(1).max(80).optional(),
  price: z.string().optional(),
})

export const toggleProductInput = z.object({
  productId: z.coerce.number().int().positive(),
})

export const toggleCategoryInput = z.object({
  categoryId: z.coerce.number().int().positive(),
})
