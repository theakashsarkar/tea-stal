import { data, redirect, useFetcher, useLoaderData } from "react-router"
import { Package, ShoppingBag, UtensilsCrossed } from "lucide-react"
import { toast } from "sonner"
import { Button } from "~/components/ui/button"
import { createOrder } from "~/features/orders/orders.server"
import { tableOccupancy } from "~/features/reports/reports.server"
import { requireAuth } from "~/lib/auth.server"
import { DomainError, messageFor } from "~/lib/errors"
import type { Route } from "./+types/order-new"

export async function loader({ request }: Route.LoaderArgs) {
  await requireAuth(request)
  return { tables: await tableOccupancy() }
}

export async function action({ request }: Route.ActionArgs) {
  await requireAuth(request)
  const formData = await request.formData()
  const orderType = String(formData.get("orderType") ?? "")
  const tableIdRaw = formData.get("tableId")

  if (
    orderType !== "TABLE" &&
    orderType !== "COUNTER" &&
    orderType !== "PARCEL"
  ) {
    return data({ ok: false, error: "UNKNOWN_INTENT" } as const)
  }

  if (orderType === "TABLE" && !tableIdRaw) {
    return data({ ok: false, error: "PICK_TABLE" } as const)
  }

  try {
    const order = await createOrder({
      orderType,
      tableId: tableIdRaw ? Number(tableIdRaw) : undefined,
    })
    throw redirect(`/orders/${order.id}`)
  } catch (err) {
    if (err instanceof DomainError) {
      return data({ ok: false, error: err.code } as const)
    }
    throw err
  }
}

const OPTIONS = [
  {
    type: "TABLE" as const,
    icon: UtensilsCrossed,
    title: "Table Order",
    description: "Customer sitting at a table",
  },
  {
    type: "COUNTER" as const,
    icon: ShoppingBag,
    title: "Counter",
    description: "Standing customer, quick sale",
  },
  {
    type: "PARCEL" as const,
    icon: Package,
    title: "Parcel",
    description: "Takeaway order",
  },
]

export default function NewOrder() {
  const { tables } = useLoaderData<typeof loader>()
  const fetcher = useFetcher()
  const busy = fetcher.state !== "idle"

  if (fetcher.data && !fetcher.data.ok && fetcher.state === "idle") {
    toast.error(messageFor(fetcher.data.error))
  }

  return (
    <main className="mx-auto max-w-md space-y-4 p-4 pb-28">
      <div>
        <h1 className="text-xl font-bold">New Order</h1>
        <p className="text-muted-foreground text-sm">Pick the order type</p>
      </div>

      <div className="space-y-3">
        {OPTIONS.map(({ type, icon: Icon, title, description }) => (
          <div key={type} className="space-y-2">
            <fetcher.Form method="post">
              <Button
                type="submit"
                name="orderType"
                value={type}
                variant="outline"
                className="h-20 w-full justify-start gap-4 text-left"
                disabled={busy}
              >
                <span className="bg-primary/10 flex size-12 items-center justify-center rounded-xl">
                  <Icon className="text-primary size-6" />
                </span>
                <span>
                  <span className="block text-lg font-semibold">{title}</span>
                  <span className="text-muted-foreground block text-sm font-normal">
                    {description}
                  </span>
                </span>
              </Button>
            </fetcher.Form>
            {type === "TABLE" && (
              <div className="grid grid-cols-3 gap-2">
                {tables.map((t) => (
                  <fetcher.Form
                    key={t.id}
                    method="post"
                    className="contents"
                  >
                    <input type="hidden" name="tableId" value={t.id} />
                    <Button
                      type="submit"
                      name="orderType"
                      value="TABLE"
                      disabled={busy}
                      className="h-14 flex-col gap-0.5"
                    >
                      <span className="text-sm font-semibold">{t.name}</span>
                      <span className="text-xs opacity-80">
                        {t.activeCount > 0 ? `${t.activeCount} active` : "free"}
                      </span>
                    </Button>
                  </fetcher.Form>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </main>
  )
}
