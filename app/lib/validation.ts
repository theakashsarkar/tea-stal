import type { ZodType, z } from "zod"

export type ParseResult<T> =
  { ok: true; data: T } | { ok: false; error: string }

export function parseForm<S extends ZodType>(
  schema: S,
  formData: FormData,
): ParseResult<z.output<S>> {
  const raw = Object.fromEntries(formData) as Record<string, unknown>
  const result = schema.safeParse(raw)
  if (result.success) return { ok: true, data: result.data }
  const first = result.error.issues[0]
  return { ok: false, error: first?.message ?? "Invalid input." }
}
