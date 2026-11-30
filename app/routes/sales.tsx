import { Link, useLoaderData, useSearchParams } from "react-router"
import { CalendarDays } from "lucide-react"
import { Badge } from "~/components/ui/badge"
import { Card, CardContent } from "~/components/ui/card"
import { Input } from "~/components/ui/input"
import { Money } from "~/components/money"
import {
  listOrdersByDay,
  listOutstandingOrders,
  type OrderStatus,
  type OrderType,
} from "~/features/orders/orders.server"
import { requireAuth } from "~/lib/auth.server"
import { dhakaToday } from "~/lib/dates"
import { formatBDT } from "~/lib/money"
import type { Route } from "./+types/sales"

const TYPES = ["TABLE", "COUNTER", "PARCEL"] as const
const STATUSES = ["OPEN", "COMPLETED", "CANCELLED"] as const

export async function loader({ request }: Route.LoaderArgs) {
  await requireAuth(request)
  const url = new URL(request.url)
  const dayParam = url.searchParams.get("day")
  const day =
    dayParam && /^\d{4}-\d{2}-\d{2}$/.test(dayParam) ? dayParam : dhakaToday()
  const type = url.searchParams.get("type")
  const status = url.searchParams.get("status")

  if (status === "due") {
    const orders = await listOutstandingOrders()
    return { day, filters: { type: null, status: "due" }, orders }
  }

  const orders = await listOrdersByDay({
    day,
    orderType: TYPES.includes(type as OrderType)
      ? (type as OrderType)
      : undefined,
    status: STATUSES.includes(status as OrderStatus)
      ? (status as OrderStatus)
      : undefined,
  })
  return {
    day,
    filters: { type: type ?? null, status: status ?? null },
    orders,
  }
}

export default function Sales() {
  const { day, filters, orders } = useLoaderData<typeof loader>()
  const [searchParams] = useSearchParams()

  const setFilter = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams)
    if (value) params.set(key, value)
    else params.delete(key)
    window.location.search = params.toString()
  }

  const total = orders.reduce((sum, o) => sum + Number(o.totalAmount), 0)
  const totalDue = orders.reduce((sum, o) => sum + Number(o.due), 0)

  return (
    <main className="mx-auto max-w-md space-y-4 p-4 pb-28">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Sales</h1>
          <p className="text-muted-foreground flex items-center gap-1 text-sm">
            <CalendarDays className="size-4" />{" "}
            {filters.status === "due" ? "All outstanding" : day}
          </p>
        </div>
        <Input
          type="date"
          className="w-40"
          value={day}
          onChange={(e) => setFilter("day", e.target.value || null)}
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        <FilterChip
          active={!filters.type && !filters.status}
          label="All"
          onClick={() => {
            setFilter("type", null)
            setFilter("status", null)
          }}
        />
        {TYPES.map((t) => (
          <FilterChip
            key={t}
            active={filters.type === t}
            label={
              t === "TABLE" ? "Table" : t === "COUNTER" ? "Counter" : "Parcel"
            }
            onClick={() => setFilter("type", filters.type === t ? null : t)}
          />
        ))}
        <FilterChip
          active={filters.status === "due"}
          label="Due"
          onClick={() =>
            setFilter("status", filters.status === "due" ? null : "due")
          }
          destructive
        />
      </div>

      <p className="text-muted-foreground text-sm">
        {orders.length} orders · {formatBDT(total.toFixed(2))}
        {filters.status === "due" && (
          <> due of {formatBDT(totalDue.toFixed(2))}</>
        )}
      </p>

      <Card>
        <CardContent className="divide-y p-0">
          {orders.length === 0 ? (
            <p className="text-muted-foreground p-6 text-center text-sm">
              No orders found.
            </p>
          ) : (
            orders.map((order) => (
              <Link
                key={order.id}
                to={`/orders/${order.id}`}
                className="hover:bg-muted flex items-center justify-between p-3"
              >
                <div>
                  <p className="text-sm font-medium">
                    #{String(order.orderSeq).padStart(3, "0")}{" "}
                    {order.customerLabel}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {order.tableName ??
                      (order.orderType === "COUNTER" ? "Counter" : "Parcel")}
                    {filters.status === "due" && order.orderDate !== day
                      ? ` · ${order.orderDate}`
                      : ""}
                    {order.status !== "OPEN" &&
                      ` · ${order.status.toLowerCase()}`}
                  </p>
                </div>
                <div className="text-right">
                  <Money
                    value={order.totalAmount}
                    className="text-sm font-semibold tabular-nums"
                  />
                  <div className="mt-0.5">
                    {Number(order.due) > 0 && order.status !== "CANCELLED" ? (
                      <Badge variant="destructive" className="text-[10px]">
                        due <Money value={order.due} />
                      </Badge>
                    ) : order.paymentStatus === "PAID" ? (
                      <Badge variant="outline" className="text-[10px]">
                        paid
                      </Badge>
                    ) : order.status === "CANCELLED" ? (
                      <Badge className="bg-red-100 text-[10px] text-red-800">
                        cancelled
                      </Badge>
                    ) : null}
                  </div>
                </div>
              </Link>
            ))
          )}
        </CardContent>
      </Card>
    </main>
  )
}

function FilterChip({
  active,
  label,
  onClick,
  destructive,
}: {
  active: boolean
  label: string
  onClick: () => void
  destructive?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-8 rounded-full px-3.5 text-sm font-medium ${
        active
          ? destructive
            ? "bg-destructive text-white"
            : "bg-primary text-primary-foreground"
          : "bg-muted text-muted-foreground"
      }`}
    >
      {label}
    </button>
  )
}
