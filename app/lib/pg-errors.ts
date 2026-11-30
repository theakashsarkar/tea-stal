type PgError = { code?: string; constraint?: string }

export function isPgError(
  err: unknown,
  sqlState: string,
  constraint?: string,
): boolean {
  const e = err as PgError
  return e?.code === sqlState && (!constraint || e.constraint === constraint)
}

export function isUniqueViolation(err: unknown, constraint?: string): boolean {
  return isPgError(err, "23505", constraint)
}

export function isCheckViolation(err: unknown, constraint?: string): boolean {
  return isPgError(err, "23514", constraint)
}
