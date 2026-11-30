import { useState } from "react"
import { useFetcher } from "react-router"
import { Money } from "~/components/money"
import type { CatalogCategory } from "~/features/products/products.server"

/**
 * Big-button catalog grid. Tapping a product adds qty 1 to the order
 * (repeated taps merge into the same line). One fetcher per product keeps
 * taps responsive.
 */
export function ProductPicker({
  orderId,
  catalog,
  disabled = false,
}: {
  orderId: number
  catalog: CatalogCategory[]
  disabled?: boolean
}) {
  const categoriesWithProducts = catalog.filter((c) => c.products.length > 0)
  const [categoryId, setCategoryId] = useState(
    categoriesWithProducts[0]?.id ?? 0,
  )
  const active =
    categoriesWithProducts.find((c) => c.id === categoryId) ??
    categoriesWithProducts[0]

  if (!active) {
    return (
      <p className="text-muted-foreground py-8 text-center text-sm">
        No active products. Add some in Products.
      </p>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {categoriesWithProducts.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategoryId(c.id)}
            className={`h-9 shrink-0 rounded-full px-4 text-sm font-medium ${
              c.id === active.id
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {active.products.map((product) => (
          <ProductButton
            key={product.id}
            orderId={orderId}
            productId={product.id}
            name={product.name}
            price={product.price}
            disabled={disabled}
          />
        ))}
      </div>
    </div>
  )
}

function ProductButton({
  orderId,
  productId,
  name,
  price,
  disabled,
}: {
  orderId: number
  productId: number
  name: string
  price: string
  disabled: boolean
}) {
  const fetcher = useFetcher()
  const submitting = fetcher.state !== "idle"

  return (
    <fetcher.Form
      method="post"
      action={`/orders/${orderId}`}
      className="contents"
    >
      <input type="hidden" name="intent" value="add-item" />
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="qty" value="1" />
      <button
        type="submit"
        disabled={disabled || submitting}
        className={`flex h-20 flex-col items-center justify-center gap-1 rounded-xl border px-1 text-center ${
          submitting
            ? "bg-primary/10 border-primary"
            : "bg-card active:bg-muted"
        }`}
      >
        <span className="line-clamp-2 text-sm leading-tight font-medium">
          {name}
        </span>
        <Money value={price} className="text-muted-foreground text-xs" />
      </button>
    </fetcher.Form>
  )
}
