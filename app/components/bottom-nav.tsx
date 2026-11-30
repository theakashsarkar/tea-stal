import { Link, NavLink } from "react-router"
import { Home, Plus, ReceiptText, Table2, BarChart3 } from "lucide-react"

const items = [
  { to: "/", icon: Home, label: "Home" },
  { to: "/tables", icon: Table2, label: "Tables" },
  { to: "/sales", icon: ReceiptText, label: "Sales" },
  { to: "/reports", icon: BarChart3, label: "Reports" },
]

export function BottomNav() {
  return (
    <nav className="bg-background/95 supports-[backdrop-filter]:bg-background/80 fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur">
      <div className="relative mx-auto grid max-w-md grid-cols-5 items-center">
        {items.slice(0, 2).map((item) => (
          <NavItem key={item.to} {...item} />
        ))}
        <div className="flex justify-center">
          <Link
            to="/orders/new"
            className="bg-primary text-primary-foreground -mt-7 flex size-14 items-center justify-center rounded-full shadow-lg"
            aria-label="New order"
          >
            <Plus className="size-7" />
          </Link>
        </div>
        {items.slice(2).map((item) => (
          <NavItem key={item.to} {...item} />
        ))}
      </div>
      {/* safe-area padding for phones */}
      <div className="h-[env(safe-area-inset-bottom)]" />
    </nav>
  )
}

function NavItem({
  to,
  icon: Icon,
  label,
}: {
  to: string
  icon: typeof Home
  label: string
}) {
  return (
    <NavLink
      to={to}
      end={to === "/"}
      className={({ isActive }) =>
        `flex h-16 flex-col items-center justify-center gap-1 text-xs ${
          isActive ? "text-primary font-medium" : "text-muted-foreground"
        }`
      }
    >
      <Icon className="size-5" />
      {label}
    </NavLink>
  )
}
