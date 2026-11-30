type PgError = { code?: string; constraint?: string; cause?: unknown }

export function isPgError(
  err: unknown,
  sqlState: string,
  constraint?: string,
): boolean {
  // Drizzle wraps driver errors in DrizzleQueryError - walk the cause chain.
  let current: unknown = err
  for (let depth = 0; current && depth < 5; depth++) {
    const e = current as PgError
    if (e.code === sqlState && (!constraint || e.constraint === constraint)) {
      return true
    }
    current = e.cause
  }
  return false
}

export function isUniqueViolation(err: unknown, constraint?: string): boolean {
  return isPgError(err, "23505", constraint)
}

export function isCheckViolation(err: unknown, constraint?: string): boolean {
  return isPgError(err, "23514", constraint)
}
