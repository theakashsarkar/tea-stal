export class DomainError extends Error {
  code: string

  constructor(code: string, message?: string) {
    super(message ?? code)
    this.code = code
  }
}

export const errorMessages: Record<string, string> = {
  ORDER_NOT_FOUND: "Order not found.",
  ORDER_NOT_OPEN: "This order is already closed.",
  ORDER_ALREADY_CLOSED: "This order is already closed.",
  ORDER_CANCELLED: "This order is cancelled.",
  PRODUCT_NOT_FOUND: "Product not found.",
  ITEM_NOT_FOUND: "Item not found on this order.",
  OVERPAYMENT: "Collected amount exceeds the bill total.",
  PAYMENT_WOULD_EXCEED:
    "Collected amount exceeds the bill total. Collect or return the extra cash manually first.",
  INVALID_AMOUNT: "Please enter a valid amount.",
  INVALID_QTY: "Quantity must be between 1 and 999.",
  INVALID_DISCOUNT: "Please enter a valid discount.",
  DUPLICATE_NAME: "That name already exists.",
  CATEGORY_NOT_FOUND: "Category not found.",
  TABLE_NOT_FOUND: "Table not found.",
  TABLE_NOT_ACTIVE: "This table is not available.",
  PICK_TABLE: "Pick a table below.",
}

export function messageFor(code: string): string {
  return errorMessages[code] ?? "Something went wrong. Please try again."
}
