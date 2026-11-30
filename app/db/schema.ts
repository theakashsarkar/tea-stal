import { sql } from "drizzle-orm"
import {
  boolean,
  check,
  date,
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core"
import type { InferSelectModel } from "drizzle-orm"

export const shops = pgTable("shops", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  currency: text("currency").notNull().default("BDT"),
  timezone: text("timezone").notNull().default("Asia/Dhaka"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
})

export const tables = pgTable(
  "tables",
  {
    id: serial("id").primaryKey(),
    shopId: integer("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [unique("tables_shop_name_key").on(t.shopId, t.name)],
)

export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    shopId: integer("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [unique("categories_shop_name_key").on(t.shopId, t.name)],
)

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    shopId: integer("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "restrict" }),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    price: numeric("price", { precision: 10, scale: 2 }).notNull(),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique("products_shop_name_key").on(t.shopId, t.name),
    check("products_price_nonneg", sql`${t.price} >= 0`),
    index("products_category_idx").on(t.categoryId),
  ],
)

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    shopId: integer("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "restrict" }),
    orderDate: date("order_date").notNull(),
    orderSeq: integer("order_seq").notNull(),
    customerLabel: text("customer_label").notNull(),
    orderType: text("order_type").notNull(),
    tableId: integer("table_id").references(() => tables.id, {
      onDelete: "restrict",
    }),
    status: text("status").notNull().default("OPEN"),
    subtotal: numeric("subtotal", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    discountType: text("discount_type"),
    discountValue: numeric("discount_value", { precision: 12, scale: 2 }),
    discountAmount: numeric("discount_amount", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    totalAmount: numeric("total_amount", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    paidAmount: numeric("paid_amount", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    paymentStatus: text("payment_status").notNull().default("UNPAID"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  },
  (t) => [
    unique("orders_shop_date_seq_key").on(t.shopId, t.orderDate, t.orderSeq),
    check(
      "orders_type_table_pairing",
      sql`(${t.orderType} = 'TABLE' AND ${t.tableId} IS NOT NULL) OR (${t.orderType} IN ('COUNTER', 'PARCEL') AND ${t.tableId} IS NULL)`,
    ),
    check(
      "orders_status_valid",
      sql`${t.status} IN ('OPEN', 'COMPLETED', 'CANCELLED')`,
    ),
    check(
      "orders_payment_status_valid",
      sql`${t.paymentStatus} IN ('UNPAID', 'PARTIALLY_PAID', 'PAID')`,
    ),
    check(
      "orders_discount_type_valid",
      sql`${t.discountType} IS NULL OR ${t.discountType} IN ('FIXED', 'PERCENT')`,
    ),
    check(
      "orders_discount_value_nonneg",
      sql`${t.discountValue} IS NULL OR ${t.discountValue} >= 0`,
    ),
    check(
      "orders_discount_percent_max",
      sql`${t.discountType} <> 'PERCENT' OR ${t.discountValue} <= 100`,
    ),
    check("orders_subtotal_nonneg", sql`${t.subtotal} >= 0`),
    check("orders_discount_amount_nonneg", sql`${t.discountAmount} >= 0`),
    check("orders_total_nonneg", sql`${t.totalAmount} >= 0`),
    check(
      "orders_paid_valid",
      sql`${t.paidAmount} >= 0 AND ${t.paidAmount} <= ${t.totalAmount}`,
    ),
    check("orders_seq_positive", sql`${t.orderSeq} > 0`),
    index("orders_day_idx").on(t.shopId, t.orderDate.desc()),
    index("orders_open_table_idx")
      .on(t.tableId)
      .where(sql`status = 'OPEN' AND table_id IS NOT NULL`),
    index("orders_outstanding_idx")
      .on(t.orderDate)
      .where(sql`status = 'COMPLETED' AND payment_status <> 'PAID'`),
  ],
)

export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    productName: text("product_name").notNull(),
    unitPrice: numeric("unit_price", { precision: 10, scale: 2 }).notNull(),
    qty: integer("qty").notNull(),
    lineTotal: numeric("line_total", { precision: 12, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique("order_items_order_product_key").on(t.orderId, t.productId),
    check("order_items_qty_positive", sql`${t.qty} > 0 AND ${t.qty} <= 999`),
    check("order_items_unit_price_nonneg", sql`${t.unitPrice} >= 0`),
    check("order_items_line_total_nonneg", sql`${t.lineTotal} >= 0`),
    index("order_items_order_idx").on(t.orderId),
  ],
)

export const payments = pgTable(
  "payments",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    method: text("method").notNull().default("CASH"),
    reference: text("reference"),
    clientNonce: text("client_nonce"),
    paidOn: date("paid_on").notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      "payments_method_valid",
      sql`${t.method} IN ('CASH', 'BKASH', 'NAGAD', 'OTHER')`,
    ),
    check("payments_amount_positive", sql`${t.amount} > 0`),
    uniqueIndex("payments_nonce_key")
      .on(t.orderId, t.clientNonce)
      .where(sql`client_nonce IS NOT NULL`),
    index("payments_order_idx").on(t.orderId),
    index("payments_day_idx").on(t.paidOn),
  ],
)

export const expenses = pgTable(
  "expenses",
  {
    id: serial("id").primaryKey(),
    shopId: integer("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "restrict" }),
    label: text("label").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    expenseDate: date("expense_date").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check("expenses_amount_positive", sql`${t.amount} > 0`),
    index("expenses_day_idx").on(t.shopId, t.expenseDate.desc()),
  ],
)

export const orderSequences = pgTable(
  "order_sequences",
  {
    shopId: integer("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "restrict" }),
    seqDate: date("seq_date").notNull(),
    lastSeq: integer("last_seq").notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.shopId, t.seqDate] }),
    check("order_sequences_last_seq_nonneg", sql`${t.lastSeq} >= 0`),
  ],
)

export type Shop = InferSelectModel<typeof shops>
export type StallTable = InferSelectModel<typeof tables>
export type Category = InferSelectModel<typeof categories>
export type Product = InferSelectModel<typeof products>
export type Order = InferSelectModel<typeof orders>
export type OrderItem = InferSelectModel<typeof orderItems>
export type Payment = InferSelectModel<typeof payments>
export type Expense = InferSelectModel<typeof expenses>
