import { useLoaderData, useSearchParams } from "react-router"
import { CalendarDays, TrendingUp } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card"
import { Input } from "~/components/ui/input"
import { Money } from "~/components/money"
import {
  daySummary,
  productSales,
  salesByType,
} from "~/features/reports/reports.server"
import { requireAuth } from "~/lib/auth.server"
import { dhakaToday } from "~/lib/dates"
import type { Route } from "./+types/reports"

export async function loader({ request }: Route.LoaderArgs) {
  await requireAuth(request)
  const url = new URL(request.url)
  const dayParam = url.searchParams.get("day")
  const day =
    dayParam && /^\d{4}-\d{2}-\d{2}$/.test(dayParam) ? dayParam : dhakaToday()
  const [summary, byProduct, byType] = await Promise.all([
    daySummary(day),
    productSales(day),
    salesByType(day),
  ])
  return { day, summary, byProduct, byType }
}

const TYPE_LABELS: Record<string, string> = {
  TABLE: "Table orders",
  COUNTER: "Counter orders",
  PARCEL: "Parcel orders",
}

export default function Reports() {
  const { day, summary, byProduct, byType } = useLoaderData<typeof loader>()
  const [searchParams] = useSearchParams()

  return (
    <main className="mx-auto max-w-md space-y-4 p-4 pb-28">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Reports</h1>
          <p className="text-muted-foreground flex items-center gap-1 text-sm">
            <CalendarDays className="size-4" /> {day} · as of now
          </p>
        </div>
        <Input
          type="date"
          className="w-40"
          value={day}
          onChange={(e) => {
            const d = e.target.value
            if (d) {
              const params = new URLSearchParams(searchParams)
              params.set("day", d)
              window.location.search = params.toString()
            }
          }}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4">
          <p className="text-muted-foreground text-xs font-medium">Sales</p>
          <Money
            value={summary.sales}
            className="text-xl font-bold tabular-nums"
          />
        </Card>
        <Card className="p-4">
          <p className="text-muted-foreground text-xs font-medium">Received</p>
          <Money
            value={summary.received}
            className="text-xl font-bold tabular-nums"
          />
        </Card>
        <Card className="p-4">
          <p className="text-muted-foreground text-xs font-medium">
            Outstanding due
          </p>
          <Money
            value={summary.due}
            className={`text-xl font-bold tabular-nums ${Number(summary.due) > 0 ? "text-destructive" : ""}`}
          />
          <p className="text-muted-foreground mt-0.5 text-[11px]">all days</p>
        </Card>
        <Card className="p-4">
          <p className="text-muted-foreground text-xs font-medium">Expenses</p>
          <Money
            value={summary.expenses}
            className="text-xl font-bold tabular-nums"
          />
        </Card>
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
        <p className="text-muted-foreground px-4 pb-3 text-[11px]">
          Received − expenses. No ingredient costs tracked; manual cash refunds
          are not deducted.
        </p>
      </Card>

      {byType.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">By order type</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {byType.map((t) => (
              <div
                key={t.orderType}
                className="flex items-center justify-between text-sm"
              >
                <span className="text-muted-foreground">
                  {TYPE_LABELS[t.orderType] ?? t.orderType} ({t.count})
                </span>
                <Money value={t.amount} className="tabular-nums" />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Product sales</CardTitle>
        </CardHeader>
        <CardContent className="divide-y p-0">
          {byProduct.length === 0 ? (
            <p className="text-muted-foreground p-4 text-center text-sm">
              No sales on this day.
            </p>
          ) : (
            byProduct.map((p) => (
              <div
                key={p.productName}
                className="flex items-center justify-between p-3 text-sm"
              >
                <span>{p.productName}</span>
                <span className="flex items-center gap-3">
                  <span className="text-muted-foreground tabular-nums">
                    ×{p.qty}
                  </span>
                  <Money
                    value={p.amount}
                    className="font-medium tabular-nums"
                  />
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </main>
  )
}
