const dhakaFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Dhaka",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

/** Current calendar date in Bangladesh as "YYYY-MM-DD". */
export function dhakaToday(): string {
  return dhakaFormatter.format(new Date())
}

/** Calendar date in Bangladesh for an arbitrary instant, as "YYYY-MM-DD". */
export function dhakaDayOf(instant: Date): string {
  return dhakaFormatter.format(instant)
}
