import { Link } from "react-router"
import { Plus } from "lucide-react"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { Separator } from "~/components/ui/separator"
import { CheckoutDialog } from "~/components/checkout-dialog"
import { PaymentDialog } from "~/components/payment-dialog"
import { Money } from "~/components/money"
import type { OrderWithDetails } from "~/features/orders/orders.server"

const statusBadge = {
  OPEN: { label: "Open", className: "bg-blue-100 text-blue-800" },
  COMPLETED: { label: "Closed", className: "bg-green-100 text-green-800" },
  CANCELLED: { label: "Cancelled", className: "bg-red-100 text-red-800" },
} as const

const paymentBadge = {
  UNPAID: { label: "Unpaid", variant: "destructive" as const },
  PARTIALLY_PAID: { label: "Partial", variant: "secondary" as const },
  PAID: { label: "Paid", variant: "outline" as const },
}

export function OrderCard({ order }: { order: OrderWithDetails }) {
  const items = order.items
  const due = order.due
  const isOpen = order.status === "OPEN"
  const status = statusBadge[order.status as keyof typeof statusBadge]
  const payStatus =
    paymentBadge[order.paymentStatus as keyof typeof paymentBadge]

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">{order.customerLabel}</CardTitle>
          <div className="flex gap-1.5">
            <Badge variant={payStatus.variant}>{payStatus.label}</Badge>
            {!isOpen && (
              <Badge className={status.className}>{status.label}</Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-1 pb-2">
        {items.length === 0 ? (
          <p className="text-muted-foreground py-2 text-sm">No items yet.</p>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between text-sm"
            >
              <span>
                {item.productName} × {item.qty}
              </span>
              <Money value={item.lineTotal} className="tabular-nums" />
            </div>
          ))
        )}
        <Separator className="my-2" />
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Total</span>
          <Money
            value={order.totalAmount}
            className="font-semibold tabular-nums"
          />
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Paid</span>
          <Money value={order.paidAmount} className="tabular-nums" />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground text-sm">Due</span>
          <Money
            value={due}
            className={`font-semibold tabular-nums ${Number(due) > 0 ? "text-destructive" : "text-green-700"}`}
          />
        </div>
      </CardContent>
      <CardFooter className="gap-2 pt-0">
        {isOpen ? (
          <>
            <Button
              variant="secondary"
              className="h-12 flex-1 text-base"
              asChild
            >
              <Link to={`/orders/${order.id}`}>
                <Plus className="size-5" /> Items
              </Link>
            </Button>
            <PaymentDialog orderId={order.id} due={due} />
            <CheckoutDialog
              orderId={order.id}
              due={due}
              customerLabel={order.customerLabel}
            />
          </>
        ) : (
          <>
            {Number(due) > 0 && order.status !== "CANCELLED" && (
              <PaymentDialog
                orderId={order.id}
                due={due}
                label={`Collect due from ${order.customerLabel}`}
              />
            )}
            <Button variant="outline" className="h-12 flex-1 text-base" asChild>
              <Link to={`/orders/${order.id}`}>View</Link>
            </Button>
          </>
        )}
      </CardFooter>
    </Card>
  )
}
