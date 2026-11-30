import { describe, expect, it } from "vitest"
import { dhakaDayOf, dhakaToday } from "./dates"

describe("dhakaDayOf", () => {
  it("maps UTC instants to the Dhaka calendar date", () => {
    // 18:00 UTC = 00:00 next day in Dhaka (UTC+6)
    expect(dhakaDayOf(new Date("2026-11-30T18:00:00Z"))).toBe("2026-12-01")
  })

  it("keeps late-evening UTC instants on the same Dhaka day", () => {
    // 17:59:59 UTC = 23:59:59 Dhaka - same day
    expect(dhakaDayOf(new Date("2026-11-30T17:59:59Z"))).toBe("2026-11-30")
  })

  it("handles the day boundary from the Dhaka perspective", () => {
    // 06:00 UTC = 12:00 Dhaka
    expect(dhakaDayOf(new Date("2026-06-15T06:00:00Z"))).toBe("2026-06-15")
  })
})

describe("dhakaToday", () => {
  it("returns an ISO-shaped date string", () => {
    expect(dhakaToday()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
