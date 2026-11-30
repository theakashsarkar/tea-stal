import { useEffect, useState } from "react"
import { useFetcher } from "react-router"
import { toast } from "sonner"
import { CheckCircle2 } from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "~/components/ui/alert-dialog"
import { Button } from "~/components/ui/button"
import { messageFor } from "~/lib/errors"
import { formatBDT } from "~/lib/money"
import type { OrderActionData } from "~/lib/action-results"

type CheckoutDialogProps = {
  orderId: number
  due: string
  customerLabel: string
  trigger?: React.ReactNode
}

export function CheckoutDialog({
  orderId,
  due,
  customerLabel,
  trigger,
}: CheckoutDialogProps) {
  const fetcher = useFetcher<OrderActionData>()
  const [open, setOpen] = useState(false)
  const hasDue = Number(due) > 0
  const submitting = fetcher.state !== "idle"

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data) {
      if (fetcher.data.ok) {
        toast.success(`${customerLabel} checked out.`)
      } else if (fetcher.data.error) {
        toast.error(messageFor(fetcher.data.error))
        setOpen(false)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.state, fetcher.data])

  return (
    <AlertDialog
      open={open}
      onOpenChange={(v) => {
        if (!submitting) setOpen(v)
      }}
    >
      <AlertDialogTrigger asChild>
        {trigger ?? (
          <Button className="h-12 flex-1 text-base" variant="default">
            <CheckCircle2 className="size-5" /> Checkout
          </Button>
        )}
      </AlertDialogTrigger>
      <AlertDialogContent className="max-w-sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Checkout {customerLabel}?</AlertDialogTitle>
          <AlertDialogDescription>
            {hasDue ? (
              <>
                This bill still has{" "}
                <span className="text-destructive font-semibold">
                  {formatBDT(due)} due
                </span>
                . The order will be closed and stay in the outstanding list
                until it is fully paid.
              </>
            ) : (
              "This bill is fully paid. The order will be closed."
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={submitting}>Back</AlertDialogCancel>
          <fetcher.Form method="post" action={`/orders/${orderId}`}>
            <input type="hidden" name="intent" value="checkout" />
            <AlertDialogAction disabled={submitting} className="w-full">
              {submitting
                ? "Closing..."
                : hasDue
                  ? `Close with ${formatBDT(due)} due`
                  : "Close bill"}
            </AlertDialogAction>
          </fetcher.Form>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
