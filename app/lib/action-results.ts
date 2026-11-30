export type OrderActionData =
  { ok: true; paid?: string } | { ok: false; error: string }

export type SimpleActionData = { ok: true } | { ok: false; error: string }
