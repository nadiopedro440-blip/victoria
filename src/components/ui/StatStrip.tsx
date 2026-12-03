import type { ComponentProps } from 'react'
import KpiCard from './KpiCard'

export default function StatStrip({ items }: { items: ComponentProps<typeof KpiCard>[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 mb-4">
      {items.map((i) => (
        <KpiCard key={i.label} {...i} />
      ))}
    </div>
  )
}