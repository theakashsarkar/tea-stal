import { formatBDT } from "~/lib/money"

export function Money({
  value,
  className,
}: {
  value: string
  className?: string
}) {
  return <span className={className}>{formatBDT(value)}</span>
}
