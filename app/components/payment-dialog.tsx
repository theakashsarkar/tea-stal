import { useEffect, useState } from "react"
import { useFetcher } from "react-router"
import { toast } from "sonner"
import { Banknote, HandCoins } from "lucide-react"
import { Button } from "~/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/components/ui/dialog"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group"
import { messageFor } from "~/lib/errors"
import { formatBDT } from "~/lib/money"

import type { OrderActionData } from "~/lib/action-results"

type PaymentDialogProps = {
  orderId: number
  due: string
  label?: string
  trigger?: React.ReactNode
  onDone?: () => void
}

const QUICK_AMOUNTS = ["20", "50", "100"]

export function PaymentDialog({
  orderId,
  due,
  label = "Receive Payment",
  trigger,
  onDone,
}: PaymentDialogProps) {
  const fetcher = useFetcher<OrderActionData>()
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState(due)
  const [method, setMethod] = useState("CASH")
  const [nonce, setNonce] = useState("")

  useEffect(() => {
    if (open) {
      setAmount(due)
      setMethod("CASH")
      setNonce(crypto.randomUUID())
    }
  }, [open, due])

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data) {
      if (fetcher.data.ok) {
        toast.success(
          formatBDT(fetcher.data.paid ?? "0") + " payment received.",
        )
        setOpen(false)
        onDone?.()
      } else if (fetcher.data.error) {
        toast.error(messageFor(fetcher.data.error))
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.state, fetcher.data])

  const submitting = fetcher.state !== "idle"

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button className="h-12 flex-1 text-base">
            <HandCoins className="size-5" /> Payment
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-lg">{label}</DialogTitle>
          <DialogDescription>
            Due: <span className="font-semibold">{formatBDT(due)}</span>
          </DialogDescription>
        </DialogHeader>
        <fetcher.Form
          method="post"
          action={`/orders/${orderId}`}
          className="space-y-4"
          onSubmit={() => setNonce(crypto.randomUUID())}
        >
          <input type="hidden" name="intent" value="pay" />
          <input type="hidden" name="nonce" value={nonce} />
          <input type="hidden" name="method" value={method} />

          <div className="grid grid-cols-4 gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-11 text-sm font-semibold"
              onClick={() => setAmount(due)}
            >
              Full
            </Button>
            {QUICK_AMOUNTS.map((a) => (
              <Button
                key={a}
                type="button"
                variant="outline"
                className="h-11 text-sm font-semibold"
                onClick={() => setAmount(a)}
              >
                ৳{a}
              </Button>
            ))}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pay-amount">Amount (৳)</Label>
            <Input
              id="pay-amount"
              name="amount"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="h-12 text-lg"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label>Method</Label>
            <ToggleGroup
              type="single"
              value={method}
              onValueChange={(v) => v && setMethod(v)}
              className="w-full"
            >
              <ToggleGroupItem value="CASH" className="h-10 flex-1">
                <Banknote className="size-4" /> Cash
              </ToggleGroupItem>
              <ToggleGroupItem value="BKASH" className="h-10 flex-1">
                bKash
              </ToggleGroupItem>
              <ToggleGroupItem value="NAGAD" className="h-10 flex-1">
                Nagad
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          {(method === "BKASH" || method === "NAGAD") && (
            <div className="space-y-1.5">
              <Label htmlFor="pay-reference">TrxID (optional)</Label>
              <Input id="pay-reference" name="reference" className="h-10" />
            </div>
          )}

          <Button
            type="submit"
            className="h-12 w-full text-base"
            disabled={submitting || !amount}
          >
            {submitting ? "Recording..." : "Receive"}
          </Button>
        </fetcher.Form>
      </DialogContent>
    </Dialog>
  )
}
