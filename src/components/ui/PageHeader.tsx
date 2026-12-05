import type { ReactNode } from 'react'

interface Props {
  title: string
  subtitle?: string
  actions?: ReactNode
}

export default function PageHeader({ title, subtitle, actions }: Props) {
  return (
    <div className="page-head mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 className="text-[20px] font-semibold">{title}</h2>
        {subtitle && <p className="mt-1 text-[13.5px] text-muted max-w-2xl">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}