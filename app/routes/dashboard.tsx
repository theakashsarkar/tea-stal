import { Link, useLoaderData } from "react-router"
import {
  CalendarDays,
  ChevronRight,
  HandCoins,
  PieChart,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card"
import { Money } from "~/components/money"
import { listActiveOrders } from "~/features/orders/orders.server"
import { daySummary, tableOccupancy } from "~/features/reports/reports.server"
import { requireAuth } from "~/lib/auth.server"
import { dhakaToday } from "~/lib/dates"
import type { Route } from "./+types/dashboard"

export async function loader({ request }: Route.LoaderArgs) {
  await requireAuth(request)
  const day = dhakaToday()
  const [summary, activeOrders, tables] = await Promise.all([
    daySummary(day),
    listActiveOrders(),
    tableOccupancy(),
  ])
  return { day, summary, activeOrders, tables }
}

export default function Dashboard() {
  const { day, summary, activeOrders, tables } = useLoaderData<typeof loader>()
  const occupied = tables.filter((t) => t.activeCount > 0).length
  const available = tables.length - occupied

  return (
    <main className="mx-auto max-w-md space-y-4 p-4 pb-28">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Today</h1>
          <p className="text-muted-foreground flex items-center gap-1 text-sm">
            <CalendarDays className="size-4" /> {day}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="h-9" asChild>
            <Link to="/expenses">Expenses</Link>
          </Button>
          <Button variant="outline" size="sm" className="h-9" asChild>
            <Link to="/products">Products</Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <SummaryCard
          icon={ShoppingBag}
          label="Sales"
          value={summary.sales}
          to="/sales"
        />
        <SummaryCard
          icon={HandCoins}
          label="Received"
          value={summary.received}
          to="/sales"
        />
        <SummaryCard
          icon={Wallet}
          label="Due"
          value={summary.due}
          accent={Number(summary.due) > 0 ? "text-destructive" : undefined}
          to="/sales?status=due"
        />
        <SummaryCard
          icon={TrendingDown}
          label="Expenses"
          value={summary.expenses}
          to="/expenses"
        />
      </div>
      <Card>
        <CardContent className="flex items-center justify-between p-4">
          <span className="flex items-center gap-2 text-sm font-medium">
            <TrendingUp className="size-4 text-green-700" />
            Estimated profit
          </span>
          <Money
            value={summary.profit}
            className={`text-lg font-bold tabular-nums ${
              Number(summary.profit) >= 0
                ? "text-green-700"
                : "text-destructive"
            }`}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center justify-between text-base">
            Active customers
            <Badge variant="secondary">{activeOrders.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          {activeOrders.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No open orders right now.
            </p>
          ) : (
            activeOrders.map((order) => (
              <Link
                key={order.id}
                to={`/orders/${order.id}`}
                className="hover:bg-muted flex items-center justify-between rounded-lg px-2 py-2"
              >
                <span className="flex items-center gap-2 text-sm font-medium">
                  {order.customerLabel}
                  <span className="text-muted-foreground text-xs font-normal">
                    {order.tableName ??
                      (order.orderType === "COUNTER" ? "Counter" : "Parcel")}
                  </span>
                </span>
                <span className="flex items-center gap-1 text-sm">
                  <Money value={order.due} className="tabular-nums" />
                  <ChevronRight className="text-muted-foreground size-4" />
                </span>
              </Link>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center justify-between text-base">
            Tables
            <span className="text-muted-foreground text-xs font-normal">
              {available} free · {occupied} occupied
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-3 gap-2">
          {tables.map((table) => (
            <Link key={table.id} to={`/tables/${table.id}`}>
              <div
                className={`rounded-lg border p-2 text-center ${
                  table.activeCount > 0 ? "border-primary bg-primary/5" : ""
                }`}
              >
                <p className="text-xs font-semibold">{table.name}</p>
                <p className="text-muted-foreground text-[11px]">
                  {table.activeCount > 0
                    ? `${table.activeCount} active`
                    : "free"}
                </p>
              </div>
            </Link>
          ))}
        </CardContent>
      </Card>

      <Button variant="outline" className="h-12 w-full text-base" asChild>
        <Link to="/reports">
          <PieChart className="size-5" /> Reports
        </Link>
      </Button>
    </main>
  )
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  accent,
  to,
}: {
  icon: typeof ShoppingBag
  label: string
  value: string
  accent?: string
  to: string
}) {
  return (
    <Link to={to}>
      <Card className="p-4">
        <div className="text-muted-foreground flex items-center gap-2">
          <Icon className="size-4" />
          <span className="text-xs font-medium">{label}</span>
        </div>
        <Money
          value={value}
          className={`mt-1 block text-xl font-bold tabular-nums ${accent ?? ""}`}
        />
      </Card>
    </Link>
  )
}
