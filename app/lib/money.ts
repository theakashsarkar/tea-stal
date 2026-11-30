const AMOUNT_RE = /^\d+(\.\d{1,2})?$/

/**
 * Validates and normalizes a user-supplied amount to a Postgres numeric
 * string ("120" -> "120.00"). Returns null when invalid. Non-negative only;
 * negative money never crosses the domain boundary.
 */
export function parseAmount(input: string): string | null {
  const trimmed = input.trim().replace(/^৳/, "").replace(/,/g, "")
  if (!AMOUNT_RE.test(trimmed)) return null
  const [whole, frac = ""] = trimmed.split(".")
  return `${whole}.${(frac + "00").slice(0, 2)}`
}

/** "125.00" -> "৳125", "125.50" -> "৳125.50" */
export function formatBDT(amount: string): string {
  const value = Number(amount)
  if (Number.isNaN(value)) return "৳?"
  const formatted = value.toFixed(2).replace(/\.00$/, "")
  return `৳${formatted}`
}

export function formatCustomerLabel(seq: number): string {
  return `Customer #${String(seq).padStart(3, "0")}`
}
