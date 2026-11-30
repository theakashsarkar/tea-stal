import { data, redirect, useFetcher, useLoaderData } from "react-router"
import { UserRoundPlus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "~/components/ui/button"
import { OrderCard } from "~/components/order-card"
import {
  createOrder,
  getOrder,
  listOpenOrdersByTable,
} from "~/features/orders/orders.server"
import { getTable } from "~/features/tables/tables.server"
import { requireAuth } from "~/lib/auth.server"
import { DomainError, messageFor } from "~/lib/errors"
import type { Route } from "./+types/table-detail"

export async function loader({ request, params }: Route.LoaderArgs) {
  await requireAuth(request)
  const tableId = Number(params.tableId)
  if (!Number.isInteger(tableId) || tableId <= 0) throw redirect("/tables")
  try {
    const [table, orders] = await Promise.all([
      getTable(tableId),
      listOpenOrdersByTable(tableId),
    ])
    const withDetails = await Promise.all(orders.map((o) => getOrder(o.id)))
    return { table, orders: withDetails }
  } catch (err) {
    if (err instanceof DomainError && err.code === "TABLE_NOT_FOUND") {
      throw redirect("/tables")
    }
    throw err
  }
}

export async function action({ request, params }: Route.ActionArgs) {
  await requireAuth(request)
  const tableId = Number(params.tableId)
  const formData = await request.formData()
  const intent = String(formData.get("intent") ?? "")

  if (intent === "new-customer") {
    try {
      const order = await createOrder({ orderType: "TABLE", tableId })
      throw redirect(`/orders/${order.id}`)
    } catch (err) {
      if (err instanceof DomainError) {
        return data({ ok: false, error: err.code } as const)
      }
      throw err
    }
  }
  return data({ ok: false, error: "UNKNOWN_INTENT" } as const)
}

export default function TableDetail() {
  const { table, orders } = useLoaderData<typeof loader>()
  const fetcher = useFetcher()
  const creating = fetcher.state !== "idle"

  if (fetcher.data && !fetcher.data.ok && fetcher.state === "idle") {
    toast.error(messageFor(fetcher.data.error))
  }

  const outstanding = orders.reduce((sum, o) => sum + Number(o.due), 0)

  return (
    <main className="mx-auto max-w-md space-y-4 p-4 pb-28">
      <div>
        <h1 className="text-xl font-bold">{table.name}</h1>
        <p className="text-muted-foreground text-sm">
          {orders.length} active{" "}
          {orders.length === 1 ? "customer" : "customers"}
          {outstanding > 0 && (
            <> · Outstanding ৳{outstanding.toFixed(2).replace(/\.00$/, "")}</>
          )}
        </p>
      </div>

      {orders.length === 0 ? (
        <p className="text-muted-foreground rounded-xl border border-dashed p-8 text-center text-sm">
          No active customers. Tap "New Customer" to start a bill.
        </p>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </div>
      )}

      <fetcher.Form
        method="post"
        className="bg-background/95 supports-[backdrop-filter]:bg-background/80 fixed inset-x-0 bottom-16 z-40 border-t p-3 backdrop-blur"
      >
        <input type="hidden" name="intent" value="new-customer" />
        <Button
          type="submit"
          className="mx-auto flex h-12 w-full max-w-md text-base"
          disabled={creating}
        >
          <UserRoundPlus className="size-5" />
          {creating ? "Creating..." : "New Customer"}
        </Button>
      </fetcher.Form>
    </main>
  )
}
