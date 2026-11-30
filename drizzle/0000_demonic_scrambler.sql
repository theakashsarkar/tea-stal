CREATE TABLE "categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"shop_id" integer NOT NULL,
	"name" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "categories_shop_name_key" UNIQUE("shop_id","name")
);
--> statement-breakpoint
CREATE TABLE "expenses" (
	"id" serial PRIMARY KEY NOT NULL,
	"shop_id" integer NOT NULL,
	"label" text NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"expense_date" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "expenses_amount_positive" CHECK ("expenses"."amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"product_name" text NOT NULL,
	"unit_price" numeric(10, 2) NOT NULL,
	"qty" integer NOT NULL,
	"line_total" numeric(12, 2) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "order_items_order_product_key" UNIQUE("order_id","product_id"),
	CONSTRAINT "order_items_qty_positive" CHECK ("order_items"."qty" > 0 AND "order_items"."qty" <= 999),
	CONSTRAINT "order_items_unit_price_nonneg" CHECK ("order_items"."unit_price" >= 0),
	CONSTRAINT "order_items_line_total_nonneg" CHECK ("order_items"."line_total" >= 0)
);
--> statement-breakpoint
CREATE TABLE "order_sequences" (
	"shop_id" integer NOT NULL,
	"seq_date" date NOT NULL,
	"last_seq" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "order_sequences_shop_id_seq_date_pk" PRIMARY KEY("shop_id","seq_date"),
	CONSTRAINT "order_sequences_last_seq_nonneg" CHECK ("order_sequences"."last_seq" >= 0)
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"shop_id" integer NOT NULL,
	"order_date" date NOT NULL,
	"order_seq" integer NOT NULL,
	"customer_label" text NOT NULL,
	"order_type" text NOT NULL,
	"table_id" integer,
	"status" text DEFAULT 'OPEN' NOT NULL,
	"subtotal" numeric(12, 2) DEFAULT '0' NOT NULL,
	"discount_type" text,
	"discount_value" numeric(12, 2),
	"discount_amount" numeric(12, 2) DEFAULT '0' NOT NULL,
	"total_amount" numeric(12, 2) DEFAULT '0' NOT NULL,
	"paid_amount" numeric(12, 2) DEFAULT '0' NOT NULL,
	"payment_status" text DEFAULT 'UNPAID' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	CONSTRAINT "orders_shop_date_seq_key" UNIQUE("shop_id","order_date","order_seq"),
	CONSTRAINT "orders_type_table_pairing" CHECK (("orders"."order_type" = 'TABLE' AND "orders"."table_id" IS NOT NULL) OR ("orders"."order_type" IN ('COUNTER', 'PARCEL') AND "orders"."table_id" IS NULL)),
	CONSTRAINT "orders_status_valid" CHECK ("orders"."status" IN ('OPEN', 'COMPLETED', 'CANCELLED')),
	CONSTRAINT "orders_payment_status_valid" CHECK ("orders"."payment_status" IN ('UNPAID', 'PARTIALLY_PAID', 'PAID')),
	CONSTRAINT "orders_discount_type_valid" CHECK ("orders"."discount_type" IS NULL OR "orders"."discount_type" IN ('FIXED', 'PERCENT')),
	CONSTRAINT "orders_discount_value_nonneg" CHECK ("orders"."discount_value" IS NULL OR "orders"."discount_value" >= 0),
	CONSTRAINT "orders_discount_percent_max" CHECK ("orders"."discount_type" <> 'PERCENT' OR "orders"."discount_value" <= 100),
	CONSTRAINT "orders_subtotal_nonneg" CHECK ("orders"."subtotal" >= 0),
	CONSTRAINT "orders_discount_amount_nonneg" CHECK ("orders"."discount_amount" >= 0),
	CONSTRAINT "orders_total_nonneg" CHECK ("orders"."total_amount" >= 0),
	CONSTRAINT "orders_paid_valid" CHECK ("orders"."paid_amount" >= 0 AND "orders"."paid_amount" <= "orders"."total_amount"),
	CONSTRAINT "orders_seq_positive" CHECK ("orders"."order_seq" > 0)
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" integer NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"method" text DEFAULT 'CASH' NOT NULL,
	"reference" text,
	"client_nonce" text,
	"paid_on" date NOT NULL,
	"paid_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payments_method_valid" CHECK ("payments"."method" IN ('CASH', 'BKASH', 'NAGAD', 'OTHER')),
	CONSTRAINT "payments_amount_positive" CHECK ("payments"."amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" serial PRIMARY KEY NOT NULL,
	"shop_id" integer NOT NULL,
	"category_id" integer NOT NULL,
	"name" text NOT NULL,
	"price" numeric(10, 2) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "products_shop_name_key" UNIQUE("shop_id","name"),
	CONSTRAINT "products_price_nonneg" CHECK ("products"."price" >= 0)
);
--> statement-breakpoint
CREATE TABLE "shops" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"currency" text DEFAULT 'BDT' NOT NULL,
	"timezone" text DEFAULT 'Asia/Dhaka' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tables" (
	"id" serial PRIMARY KEY NOT NULL,
	"shop_id" integer NOT NULL,
	"name" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tables_shop_name_key" UNIQUE("shop_id","name")
);
--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_sequences" ADD CONSTRAINT "order_sequences_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_table_id_tables_id_fk" FOREIGN KEY ("table_id") REFERENCES "public"."tables"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tables" ADD CONSTRAINT "tables_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "expenses_day_idx" ON "expenses" USING btree ("shop_id","expense_date" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "order_items_order_idx" ON "order_items" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "orders_day_idx" ON "orders" USING btree ("shop_id","order_date" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "orders_open_table_idx" ON "orders" USING btree ("table_id") WHERE status = 'OPEN' AND table_id IS NOT NULL;--> statement-breakpoint
CREATE INDEX "orders_outstanding_idx" ON "orders" USING btree ("order_date") WHERE status = 'COMPLETED' AND payment_status <> 'PAID';--> statement-breakpoint
CREATE UNIQUE INDEX "payments_nonce_key" ON "payments" USING btree ("order_id","client_nonce") WHERE client_nonce IS NOT NULL;--> statement-breakpoint
CREATE INDEX "payments_order_idx" ON "payments" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "payments_day_idx" ON "payments" USING btree ("paid_on");--> statement-breakpoint
CREATE INDEX "products_category_idx" ON "products" USING btree ("category_id");