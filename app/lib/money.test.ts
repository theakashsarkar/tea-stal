import { describe, expect, it } from "vitest"
import { formatBDT, formatCustomerLabel, parseAmount } from "./money"

describe("parseAmount", () => {
  it.each([
    ["120", "120.00"],
    ["120.5", "120.50"],
    ["120.75", "120.75"],
    ["0", "0.00"],
    ["৳50", "50.00"],
    ["1,250", "1250.00"],
  ])("normalizes %s to %s", (input, expected) => {
    expect(parseAmount(input)).toBe(expected)
  })

  it.each(["", "abc", "-5", "1.234", "1..2", "12.", "৳"])(
    "rejects %s",
    (input) => {
      expect(parseAmount(input)).toBeNull()
    },
  )
})

describe("formatBDT", () => {
  it.each([
    ["125.00", "৳125"],
    ["125.50", "৳125.50"],
    ["125.05", "৳125.05"],
    ["0.00", "৳0"],
    ["1000.00", "৳1000"],
  ])("formats %s as %s", (input, expected) => {
    expect(formatBDT(input)).toBe(expected)
  })
})

describe("formatCustomerLabel", () => {
  it("pads to three digits", () => {
    expect(formatCustomerLabel(1)).toBe("Customer #001")
    expect(formatCustomerLabel(42)).toBe("Customer #042")
    expect(formatCustomerLabel(1234)).toBe("Customer #1234")
  })
})
