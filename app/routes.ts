import { type RouteConfig, index, route } from "@react-router/dev/routes"

export default [
  index("routes/dashboard.tsx"),
  route("login", "routes/login.tsx"),
  route("tables", "routes/tables.tsx"),
  route("tables/:tableId", "routes/table-detail.tsx"),
  route("orders/new", "routes/order-new.tsx"),
  route("orders/:orderId", "routes/order-detail.tsx"),
  route("products", "routes/products.tsx"),
  route("expenses", "routes/expenses.tsx"),
  route("sales", "routes/sales.tsx"),
  route("reports", "routes/reports.tsx"),
] satisfies RouteConfig
