import { useEffect, useState } from "react"
import { data, redirect, Link, useFetcher, useLoaderData } from "react-router"
import { ArrowLeft, Minus, Plus, Tag, Trash2, XCircle } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "~/components/ui/sheet"
import { Separator } from "~/components/ui/separator"
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group"
import { CheckoutDialog } from "~/components/checkout-dialog"
import { Money } from "~/components/money"
import { PaymentDialog } from "~/components/payment-dialog"
import { ProductPicker } from "~/components/product-picker"
import {
  addItem,
  checkoutOrder,
  cancelOrder,
  getOrder,
  removeItem,
  setDiscount,
  updateQty,
} from "~/features/orders/orders.server"
import {
  addItemInput,
  payInput,
  removeItemInput,
  setDiscountInput,
  updateQtyInput,
} from "~/features/orders/orders.inputs"
import { recordPayment } from "~/features/payments/payments.server"
import { activeCatalog } from "~/features/products/products.server"
import type { OrderItem } from "~/db/schema"
import { requireAuth } from "~/lib/auth.server"
import { DomainError, messageFor } from "~/lib/errors"
import { parseForm } from "~/lib/validation"
import type { Route } from "./+types/order-detail"

export async function loader({ request, params }: Route.LoaderArgs) {
  await requireAuth(request)
  const orderId = Number(params.orderId)
  if (!Number.isInteger(orderId) || orderId <= 0) throw redirect("/")
  try {
    const [order, catalog] = await Promise.all([
      getOrder(orderId),
      activeCatalog(),
    ])
    return { order, catalog }
  } catch (err) {
    if (err instanceof DomainError && err.code === "ORDER_NOT_FOUND") {
      throw redirect("/")
    }
    throw err
  }
}

export async function action({ request, params }: Route.ActionArgs) {
  await requireAuth(request)
  const orderId = Number(params.orderId)
  const formData = await request.formData()
  const intent = String(formData.get("intent") ?? "")

  try {
    switch (intent) {
      case "add-item": {
        const parsed = parseForm(addItemInput, formData)
        if (!parsed.ok) return data({ ok: false, error: parsed.error } as const)
        await addItem({
          orderId,
          productId: parsed.data.productId,
          qty: parsed.data.qty,
        })
        return { ok: true } as const
      }
      case "update-qty": {
        const parsed = parseForm(updateQtyInput, formData)
        if (!parsed.ok) return data({ ok: false, error: parsed.error } as const)
        await updateQty({
          orderId,
          itemId: parsed.data.itemId,
          qty: parsed.data.qty,
        })
        return { ok: true } as const
      }
      case "remove-item": {
        const parsed = parseForm(removeItemInput, formData)
        if (!parsed.ok) return data({ ok: false, error: parsed.error } as const)
        await removeItem({ orderId, itemId: parsed.data.itemId })
        return { ok: true } as const
      }
      case "set-discount": {
        const parsed = parseForm(setDiscountInput, formData)
        if (!parsed.ok) return data({ ok: false, error: parsed.error } as const)
        await setDiscount({
          orderId,
          discountType: parsed.data.discountType,
          discountValue: parsed.data.discountValue,
        })
        return { ok: true } as const
      }
      case "pay": {
        const parsed = parseForm(payInput, formData)
        if (!parsed.ok) return data({ ok: false, error: parsed.error } as const)
        const result = await recordPayment({
          orderId,
          amount: parsed.data.amount,
          method: parsed.data.method,
          reference: parsed.data.reference,
          clientNonce: parsed.data.nonce,
        })
        return { ok: true, paid: result.payment.amount } as const
      }
      case "checkout": {
        const order = await checkoutOrder(orderId)
        throw redirect(order.tableId ? `/tables/${order.tableId}` : "/")
      }
      case "cancel": {
        const order = await cancelOrder(orderId)
        throw redirect(order.tableId ? `/tables/${order.tableId}` : "/")
      }
      default:
        return data({ ok: false, error: "UNKNOWN_INTENT" } as const)
    }
  } catch (err) {
    if (err instanceof DomainError) {
      return data({ ok: false, error: err.code } as const)
    }
    throw err
  }
}

export default function OrderDetail() {
  const { order, catalog } = useLoaderData<typeof loader>()
  const discountFetcher = useFetcher()
  const cancelFetcher = useFetcher()
  const [discountOpen, setDiscountOpen] = useState(false)
  const open = order.status === "OPEN"

  useEffect(() => {
    if (
      cancelFetcher.state === "idle" &&
      cancelFetcher.data &&
      !cancelFetcher.data.ok
    ) {
      toast.error(messageFor(cancelFetcher.data.error))
    }
  }, [cancelFetcher.state, cancelFetcher.data])

  return (
    <main className="mx-auto max-w-md space-y-4 p-4 pb-36">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" className="size-10" asChild>
          <Link
            to={order.tableId ? `/tables/${order.tableId}` : "/sales"}
            aria-label="Back"
          >
            <ArrowLeft className="size-5" />
          </Link>
        </Button>
        <div className="flex-1">
          <h1 className="text-xl leading-tight font-bold">
            {order.customerLabel}
          </h1>
          <p className="text-muted-foreground text-sm">
            {order.orderType === "TABLE"
              ? (order.tableName ?? "Table")
              : order.orderType === "COUNTER"
                ? "Counter"
                : "Parcel"}{" "}
            · #{String(order.orderSeq).padStart(3, "0")}
          </p>
        </div>
        {open && <Badge className="bg-blue-100 text-blue-800">Open</Badge>}
        {order.status === "COMPLETED" && (
          <Badge className="bg-green-100 text-green-800">Closed</Badge>
        )}
        {order.status === "CANCELLED" && (
          <Badge className="bg-red-100 text-red-800">Cancelled</Badge>
        )}
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Bill</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          {order.items.length === 0 ? (
            <p className="text-muted-foreground py-1 text-sm">
              Tap a product below to add it.
            </p>
          ) : (
            order.items.map((item) => (
              <ItemRow key={item.id} item={item} disabled={!open} />
            ))
          )}
          <Separator className="my-2" />
          <Row label="Subtotal" value={order.subtotal} />
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground text-sm">Discount</span>
            {open ? (
              <DiscountSheet
                open={discountOpen}
                onOpenChange={setDiscountOpen}
                fetcher={discountFetcher}
                discountType={order.discountType}
                discountValue={order.discountValue}
                discountAmount={order.discountAmount}
              />
            ) : (
              <span className="text-sm tabular-nums">
                -<Money value={order.discountAmount} />
              </span>
            )}
          </div>
          <Separator className="my-2" />
          <div className="flex items-center justify-between">
            <span className="font-semibold">Total</span>
            <Money
              value={order.totalAmount}
              className="text-lg font-bold tabular-nums"
            />
          </div>
          <Row label="Paid" value={order.paidAmount} />
          <div className="flex items-center justify-between">
            <span className="font-semibold">Due</span>
            <Money
              value={order.due}
              className={`font-bold tabular-nums ${Number(order.due) > 0 ? "text-destructive" : "text-green-700"}`}
            />
          </div>
        </CardContent>
      </Card>

      {order.payments.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Payments</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {order.payments.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between text-sm"
              >
                <span className="text-muted-foreground">
                  {p.method}
                  {p.paidOn !== order.orderDate ? ` · ${p.paidOn}` : ""}
                </span>
                <Money value={p.amount} className="tabular-nums" />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {open && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Add items</CardTitle>
          </CardHeader>
          <CardContent>
            <ProductPicker orderId={order.id} catalog={catalog} />
          </CardContent>
        </Card>
      )}

      {/* Fixed action bar */}
      <div className="bg-background/95 supports-[backdrop-filter]:bg-background/80 fixed inset-x-0 bottom-16 z-40 border-t p-3 backdrop-blur">
        <div className="mx-auto flex max-w-md items-center gap-2">
          {open ? (
            <>
              <PaymentDialog orderId={order.id} due={order.due} />
              <CheckoutDialog
                orderId={order.id}
                due={order.due}
                customerLabel={order.customerLabel}
              />
              <cancelFetcher.Form
                method="post"
                action={`/orders/${order.id}`}
                onSubmit={(e) => {
                  if (
                    !confirm(
                      `Cancel ${order.customerLabel}? Recorded payments stay in the ledger; return any cash manually.`,
                    )
                  ) {
                    e.preventDefault()
                  }
                }}
              >
                <input type="hidden" name="intent" value="cancel" />
                <Button
                  type="submit"
                  variant="outline"
                  size="icon"
                  className="text-destructive size-12"
                  aria-label="Cancel order"
                  disabled={cancelFetcher.state !== "idle"}
                >
                  <XCircle className="size-5" />
                </Button>
              </cancelFetcher.Form>
            </>
          ) : (
            Number(order.due) > 0 &&
            order.status !== "CANCELLED" && (
              <PaymentDialog
                orderId={order.id}
                due={order.due}
                label="Collect due"
                trigger={
                  <Button className="h-12 w-full text-base">
                    Collect due (<Money value={order.due} />)
                  </Button>
                }
              />
            )
          )}
        </div>
      </div>
    </main>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <Money value={value} className="tabular-nums" />
    </div>
  )
}

function ItemRow({ item, disabled }: { item: OrderItem; disabled: boolean }) {
  const fetcher = useFetcher()
  return (
    <div className="flex items-center gap-2 py-1">
      <span className="flex-1 text-sm">
        {item.productName}{" "}
        <span className="text-muted-foreground">
          (<Money value={item.unitPrice} />)
        </span>
      </span>
      <div className="flex items-center gap-1">
        {disabled ? (
          <span className="w-14 text-center text-sm tabular-nums">
            ×{item.qty}
          </span>
        ) : (
          <>
            <fetcher.Form method="post">
              <input type="hidden" name="intent" value="update-qty" />
              <input type="hidden" name="itemId" value={item.id} />
              <input type="hidden" name="qty" value={item.qty - 1} />
              <Button
                type="submit"
                variant="outline"
                size="icon"
                className="size-8"
                disabled={item.qty <= 1 || fetcher.state !== "idle"}
                aria-label={`Decrease ${item.productName}`}
              >
                <Minus className="size-4" />
              </Button>
            </fetcher.Form>
            <span className="w-8 text-center text-sm font-medium tabular-nums">
              {item.qty}
            </span>
            <fetcher.Form method="post">
              <input type="hidden" name="intent" value="update-qty" />
              <input type="hidden" name="itemId" value={item.id} />
              <input type="hidden" name="qty" value={item.qty + 1} />
              <Button
                type="submit"
                variant="outline"
                size="icon"
                className="size-8"
                disabled={fetcher.state !== "idle"}
                aria-label={`Increase ${item.productName}`}
              >
                <Plus className="size-4" />
              </Button>
            </fetcher.Form>
            <fetcher.Form method="post">
              <input type="hidden" name="intent" value="remove-item" />
              <input type="hidden" name="itemId" value={item.id} />
              <Button
                type="submit"
                variant="ghost"
                size="icon"
                className="text-destructive size-8"
                disabled={fetcher.state !== "idle"}
                aria-label={`Remove ${item.productName}`}
              >
                <Trash2 className="size-4" />
              </Button>
            </fetcher.Form>
          </>
        )}
        <Money
          value={item.lineTotal}
          className="w-16 text-right text-sm font-medium tabular-nums"
        />
      </div>
    </div>
  )
}

function DiscountSheet({
  open,
  onOpenChange,
  fetcher,
  discountType,
  discountValue,
  discountAmount,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  fetcher: ReturnType<typeof useFetcher>
  discountType: string | null
  discountValue: string | null
  discountAmount: string
}) {
  const [type, setType] = useState(discountType ?? "FIXED")
  const [value, setValue] = useState(discountValue ?? "")

  useEffect(() => {
    if (open) {
      setType(discountType ?? "FIXED")
      setValue(discountValue ?? "")
    }
  }, [open, discountType, discountValue])

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data) {
      onOpenChange(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.state, fetcher.data])

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 gap-1 text-sm tabular-nums"
        >
          <Tag className="size-3.5" />
          -<Money value={discountAmount} />
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="mx-auto max-w-md rounded-t-2xl">
        <SheetHeader>
          <SheetTitle>Discount</SheetTitle>
          <SheetDescription>
            Fixed amount (৳) or percentage (%) — capped at the bill total.
          </SheetDescription>
        </SheetHeader>
        <fetcher.Form method="post" className="space-y-4 pt-2">
          <input type="hidden" name="intent" value="set-discount" />
          <input type="hidden" name="type" value={type} />
          <ToggleGroup
            type="single"
            value={type}
            onValueChange={(v) => v && setType(v)}
            className="w-full"
          >
            <ToggleGroupItem value="FIXED" className="h-11 flex-1 text-base">
              ৳ Fixed
            </ToggleGroupItem>
            <ToggleGroupItem value="PERCENT" className="h-11 flex-1 text-base">
              % Percent
            </ToggleGroupItem>
          </ToggleGroup>
          <div className="space-y-1.5">
            <Label htmlFor="discount-value">
              {type === "FIXED" ? "Amount (৳)" : "Percent (%)"}
            </Label>
            <Input
              id="discount-value"
              name="value"
              inputMode="decimal"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="h-12 text-lg"
              placeholder={type === "FIXED" ? "e.g. 5" : "e.g. 10"}
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="submit"
              className="h-12 flex-1 text-base"
              disabled={fetcher.state !== "idle"}
            >
              Save
            </Button>
            <Button
              type="submit"
              variant="outline"
              className="h-12 text-base"
              disabled={fetcher.state !== "idle"}
              onClick={() => setType("none")}
            >
              Remove
            </Button>
          </div>
        </fetcher.Form>
      </SheetContent>
    </Sheet>
  )
}
