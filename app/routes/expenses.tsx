import { useEffect } from "react"
import { data, useFetcher, useLoaderData, useSearchParams } from "react-router"
import { CalendarDays, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "~/components/ui/button"
import { Card, CardContent } from "~/components/ui/card"
import { Input } from "~/components/ui/input"
import { Money } from "~/components/money"
import {
  addExpense,
  deleteExpense,
  listExpensesByDay,
  recentExpenseLabels,
} from "~/features/expenses/expenses.server"
import {
  addExpenseInput,
  deleteExpenseInput,
} from "~/features/expenses/expenses.inputs"
import { requireAuth } from "~/lib/auth.server"
import { dhakaToday } from "~/lib/dates"
import { messageFor } from "~/lib/errors"
import { parseForm } from "~/lib/validation"
import type { Route } from "./+types/expenses"

export async function loader({ request }: Route.LoaderArgs) {
  await requireAuth(request)
  const url = new URL(request.url)
  const dayParam = url.searchParams.get("day")
  const day =
    dayParam && /^\d{4}-\d{2}-\d{2}$/.test(dayParam) ? dayParam : dhakaToday()
  const [expenses, labels] = await Promise.all([
    listExpensesByDay(day),
    recentExpenseLabels(),
  ])
  return { day, expenses, labels }
}

export async function action({ request }: Route.ActionArgs) {
  await requireAuth(request)
  const formData = await request.formData()
  const intent = String(formData.get("intent") ?? "")

  try {
    if (intent === "create") {
      const parsed = parseForm(addExpenseInput, formData)
      if (!parsed.ok) return data({ ok: false, error: parsed.error } as const)
      await addExpense(parsed.data)
      return { ok: true } as const
    }
    if (intent === "delete") {
      const parsed = parseForm(deleteExpenseInput, formData)
      if (!parsed.ok) return data({ ok: false, error: parsed.error } as const)
      await deleteExpense(parsed.data)
      return { ok: true } as const
    }
    return data({ ok: false, error: "UNKNOWN_INTENT" } as const)
  } catch (err) {
    if (err && typeof err === "object" && "code" in err) {
      return data({
        ok: false,
        error: String((err as { code: string }).code),
      } as const)
    }
    throw err
  }
}

export default function Expenses() {
  const { day, expenses, labels } = useLoaderData<typeof loader>()
  const [searchParams] = useSearchParams()
  const fetcher = useFetcher<{ ok: boolean; error?: string }>()
  const deleteFetcher = useFetcher<{ ok: boolean; error?: string }>()
  const total = expenses.reduce((sum, e) => sum + Number(e.amount), 0)

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data) {
      if (fetcher.data.ok) {
        toast.success("Expense added.")
      } else if (fetcher.data.error) {
        toast.error(messageFor(fetcher.data.error))
      }
    }
  }, [fetcher.state, fetcher.data])

  useEffect(() => {
    if (deleteFetcher.state === "idle" && deleteFetcher.data) {
      if (deleteFetcher.data.ok) {
        toast.success("Expense deleted.")
      } else if (deleteFetcher.data.error) {
        toast.error(messageFor(deleteFetcher.data.error))
      }
    }
  }, [deleteFetcher.state, deleteFetcher.data])

  return (
    <main className="mx-auto max-w-md space-y-4 p-4 pb-28">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Expenses</h1>
          <p className="text-muted-foreground flex items-center gap-1 text-sm">
            <CalendarDays className="size-4" /> {day}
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

      <fetcher.Form method="post" className="space-y-2">
        <input type="hidden" name="intent" value="create" />
        <input type="hidden" name="expenseDate" value={day} />
        {labels.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {labels.map((label) => (
              <QuickLabelButton key={label} label={label} />
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <Input
            name="label"
            placeholder="What was it for?"
            className="h-12 flex-1 text-base"
            required
          />
          <Input
            name="amount"
            inputMode="decimal"
            placeholder="৳"
            className="h-12 w-24 text-base"
            required
          />
          <Button
            type="submit"
            className="h-12 px-6 text-base"
            disabled={fetcher.state !== "idle"}
          >
            Add
          </Button>
        </div>
      </fetcher.Form>

      <Card>
        <CardContent className="divide-y p-0">
          {expenses.length === 0 ? (
            <p className="text-muted-foreground p-6 text-center text-sm">
              No expenses on this day.
            </p>
          ) : (
            expenses.map((expense) => (
              <div
                key={expense.id}
                className="flex items-center justify-between p-3"
              >
                <span className="text-sm">{expense.label}</span>
                <span className="flex items-center gap-3">
                  <Money
                    value={expense.amount}
                    className="font-medium tabular-nums"
                  />
                  <deleteFetcher.Form method="post">
                    <input type="hidden" name="intent" value="delete" />
                    <input type="hidden" name="expenseId" value={expense.id} />
                    <Button
                      type="submit"
                      variant="ghost"
                      size="icon"
                      className="text-destructive size-8"
                      aria-label={`Delete ${expense.label}`}
                      disabled={deleteFetcher.state !== "idle"}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </deleteFetcher.Form>
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {expenses.length > 0 && (
        <p className="text-right text-sm font-semibold">
          Total: <Money value={String(total)} className="tabular-nums" />
        </p>
      )}
    </main>
  )
}

function QuickLabelButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        const form = e.currentTarget.closest("form")
        if (!form) return
        const input = form.querySelector<HTMLInputElement>(
          'input[name="label"]',
        )
        if (input) input.value = label
        input?.focus()
      }}
      className="bg-muted text-muted-foreground rounded-full px-3 py-1 text-xs"
    >
      {label}
    </button>
  )
}
