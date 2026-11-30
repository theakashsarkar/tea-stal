import { useEffect, useState } from "react"
import { data, useFetcher, useLoaderData } from "react-router"
import { Plus } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { Card } from "~/components/ui/card"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "~/components/ui/sheet"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select"
import { Money } from "~/components/money"
import {
  createCategory,
  createProduct,
  managedCatalog,
  toggleCategory,
  toggleProduct,
  updateProduct,
  type ManagedCategory,
} from "~/features/products/products.server"
import {
  createCategoryInput,
  createProductInput,
  updateProductInput,
} from "~/features/products/products.inputs"
import { requireAuth } from "~/lib/auth.server"
import { messageFor } from "~/lib/errors"
import { parseForm } from "~/lib/validation"
import type { Route } from "./+types/products"

export async function loader({ request }: Route.LoaderArgs) {
  await requireAuth(request)
  return { catalog: await managedCatalog() }
}

export async function action({ request }: Route.ActionArgs) {
  await requireAuth(request)
  const formData = await request.formData()
  const intent = String(formData.get("intent") ?? "")

  try {
    switch (intent) {
      case "create-category": {
        const parsed = parseForm(createCategoryInput, formData)
        if (!parsed.ok) return data({ ok: false, error: parsed.error } as const)
        await createCategory(parsed.data)
        return { ok: true } as const
      }
      case "create-product": {
        const parsed = parseForm(createProductInput, formData)
        if (!parsed.ok) return data({ ok: false, error: parsed.error } as const)
        await createProduct(parsed.data)
        return { ok: true } as const
      }
      case "update-product": {
        const parsed = parseForm(updateProductInput, formData)
        if (!parsed.ok) return data({ ok: false, error: parsed.error } as const)
        await updateProduct(parsed.data)
        return { ok: true } as const
      }
      case "toggle-product": {
        await toggleProduct({
          productId: Number(formData.get("productId")),
        })
        return { ok: true } as const
      }
      case "toggle-category": {
        await toggleCategory({
          categoryId: Number(formData.get("categoryId")),
        })
        return { ok: true } as const
      }
      default:
        return data({ ok: false, error: "UNKNOWN_INTENT" } as const)
    }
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

export default function Products() {
  const { catalog } = useLoaderData<typeof loader>()

  return (
    <main className="mx-auto max-w-md space-y-4 p-4 pb-28">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Products</h1>
          <p className="text-muted-foreground text-sm">Menu and prices</p>
        </div>
        <div className="flex gap-2">
          <AddCategorySheet />
          <AddProductSheet categories={catalog} />
        </div>
      </div>

      {catalog.map((category) => (
        <Card key={category.id} className="p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold">
              {category.name}
              {!category.isActive && <Badge variant="secondary">hidden</Badge>}
            </span>
            <ToggleCategoryButton categoryId={category.id} />
          </div>
          <div className="divide-y">
            {category.products.map((product) => (
              <div
                key={product.id}
                className="flex items-center justify-between py-2"
              >
                <div>
                  <p
                    className={`text-sm font-medium ${product.isActive ? "" : "text-muted-foreground line-through"}`}
                  >
                    {product.name}
                  </p>
                  <Money
                    value={product.price}
                    className="text-muted-foreground text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <EditProductSheet
                    productId={product.id}
                    name={product.name}
                    price={product.price}
                  />
                  <ToggleProductButton productId={product.id} />
                </div>
              </div>
            ))}
            {category.products.length === 0 && (
              <p className="text-muted-foreground py-2 text-sm">No products.</p>
            )}
          </div>
        </Card>
      ))}
    </main>
  )
}

function ToggleProductButton({ productId }: { productId: number }) {
  const fetcher = useFetcher()
  return (
    <fetcher.Form method="post">
      <input type="hidden" name="intent" value="toggle-product" />
      <input type="hidden" name="productId" value={productId} />
      <Button type="submit" variant="outline" size="sm" className="h-8">
        {fetcher.state !== "idle" ? "..." : "on/off"}
      </Button>
    </fetcher.Form>
  )
}

function ToggleCategoryButton({ categoryId }: { categoryId: number }) {
  const fetcher = useFetcher()
  return (
    <fetcher.Form method="post">
      <input type="hidden" name="intent" value="toggle-category" />
      <input type="hidden" name="categoryId" value={categoryId} />
      <Button type="submit" variant="ghost" size="sm" className="h-8 text-xs">
        {fetcher.state !== "idle" ? "..." : "hide/show"}
      </Button>
    </fetcher.Form>
  )
}

function AddCategorySheet() {
  const fetcher = useFetcher<{ ok: boolean; error?: string }>()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) {
      toast.success("Category added.")
      setOpen(false)
    } else if (fetcher.state === "idle" && fetcher.data?.error) {
      toast.error(messageFor(fetcher.data.error))
    }
  }, [fetcher.state, fetcher.data])

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="h-9">
          <Plus className="size-4" /> Category
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="mx-auto max-w-md rounded-t-2xl">
        <SheetHeader>
          <SheetTitle>New Category</SheetTitle>
        </SheetHeader>
        <fetcher.Form method="post" className="space-y-3 pt-2">
          <input type="hidden" name="intent" value="create-category" />
          <div className="space-y-1.5">
            <Label htmlFor="category-name">Name</Label>
            <Input
              id="category-name"
              name="name"
              required
              className="h-12 text-base"
            />
          </div>
          <Button
            type="submit"
            className="h-12 w-full text-base"
            disabled={fetcher.state !== "idle"}
          >
            Add
          </Button>
        </fetcher.Form>
      </SheetContent>
    </Sheet>
  )
}

function AddProductSheet({ categories }: { categories: ManagedCategory[] }) {
  const fetcher = useFetcher<{ ok: boolean; error?: string }>()
  const [open, setOpen] = useState(false)
  const [categoryId, setCategoryId] = useState(String(categories[0]?.id ?? ""))

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) {
      toast.success("Product added.")
      setOpen(false)
    } else if (fetcher.state === "idle" && fetcher.data?.error) {
      toast.error(messageFor(fetcher.data.error))
    }
  }, [fetcher.state, fetcher.data])

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button size="sm" className="h-9">
          <Plus className="size-4" /> Product
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="mx-auto max-w-md rounded-t-2xl">
        <SheetHeader>
          <SheetTitle>New Product</SheetTitle>
        </SheetHeader>
        <fetcher.Form method="post" className="space-y-3 pt-2">
          <input type="hidden" name="intent" value="create-product" />
          <input type="hidden" name="categoryId" value={categoryId} />
          <div className="space-y-1.5">
            <Label>Category</Label>
            <Select value={categoryId} onValueChange={setCategoryId}>
              <SelectTrigger className="h-12 w-full text-base">
                <SelectValue placeholder="Pick a category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="product-name">Name</Label>
            <Input
              id="product-name"
              name="name"
              required
              className="h-12 text-base"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="product-price">Price (৳)</Label>
            <Input
              id="product-price"
              name="price"
              inputMode="decimal"
              required
              className="h-12 text-lg"
            />
          </div>
          <Button
            type="submit"
            className="h-12 w-full text-base"
            disabled={fetcher.state !== "idle" || categories.length === 0}
          >
            Add
          </Button>
        </fetcher.Form>
      </SheetContent>
    </Sheet>
  )
}

function EditProductSheet({
  productId,
  name,
  price,
}: {
  productId: number
  name: string
  price: string
}) {
  const fetcher = useFetcher<{ ok: boolean; error?: string }>()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) {
      toast.success("Product updated. Existing bills keep old prices.")
      setOpen(false)
    } else if (fetcher.state === "idle" && fetcher.data?.error) {
      toast.error(messageFor(fetcher.data.error))
    }
  }, [fetcher.state, fetcher.data])

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="h-8">
          edit
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="mx-auto max-w-md rounded-t-2xl">
        <SheetHeader>
          <SheetTitle>Edit {name}</SheetTitle>
        </SheetHeader>
        <fetcher.Form method="post" className="space-y-3 pt-2">
          <input type="hidden" name="intent" value="update-product" />
          <input type="hidden" name="productId" value={productId} />
          <div className="space-y-1.5">
            <Label htmlFor="edit-name">Name</Label>
            <Input
              id="edit-name"
              name="name"
              defaultValue={name}
              className="h-12 text-base"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-price">Price (৳)</Label>
            <Input
              id="edit-price"
              name="price"
              inputMode="decimal"
              defaultValue={price}
              className="h-12 text-lg"
            />
          </div>
          <Button
            type="submit"
            className="h-12 w-full text-base"
            disabled={fetcher.state !== "idle"}
          >
            Save
          </Button>
        </fetcher.Form>
      </SheetContent>
    </Sheet>
  )
}
