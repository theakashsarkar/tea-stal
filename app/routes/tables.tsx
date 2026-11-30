import { Link, useLoaderData } from "react-router"
import { Users } from "lucide-react"
import { Card } from "~/components/ui/card"
import { Money } from "~/components/money"
import { requireAuth } from "~/lib/auth.server"
import { tableOccupancy } from "~/features/reports/reports.server"
import type { Route } from "./+types/tables"

export async function loader({ request }: Route.LoaderArgs) {
  await requireAuth(request)
  return { tables: await tableOccupancy() }
}

export default function Tables() {
  const { tables } = useLoaderData<typeof loader>()
  const occupied = tables.filter((t) => t.activeCount > 0).length

  return (
    <main className="mx-auto max-w-md space-y-4 p-4 pb-28">
      <div>
        <h1 className="text-xl font-bold">Tables</h1>
        <p className="text-muted-foreground text-sm">
          {occupied} of {tables.length} occupied
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {tables.map((table) => {
          const busy = table.activeCount > 0
          return (
            <Link key={table.id} to={`/tables/${table.id}`} className="block">
              <Card
                className={`flex h-36 flex-col justify-between p-4 ${
                  busy ? "border-primary" : ""
                }`}
              >
                <div className="flex items-start justify-between">
                  <span className="text-base font-bold">{table.name}</span>
                  {busy && (
                    <span className="bg-primary/10 text-primary flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold">
                      <Users className="size-3.5" />
                      {table.activeCount}
                    </span>
                  )}
                </div>
                <div>
                  {busy ? (
                    <>
                      <p className="text-muted-foreground text-xs">
                        {table.activeCount} active{" "}
                        {table.activeCount === 1 ? "customer" : "customers"}
                      </p>
                      <p className="text-sm font-semibold">
                        <Money value={table.outstanding} /> due
                      </p>
                    </>
                  ) : (
                    <p className="text-muted-foreground text-sm">Available</p>
                  )}
                </div>
              </Card>
            </Link>
          )
        })}
      </div>
    </main>
  )
}
