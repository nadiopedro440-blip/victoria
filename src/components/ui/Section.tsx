import type { ReactNode } from 'react'

interface Props {
  title: string
  subtitle?: string
  right?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
}

export default function Section({ title, subtitle, right, children, className = '', bodyClassName = 'p-5' }: Props) {
  return (
    <section className={`card ${className}`}>
      <header className="flex items-center justify-between gap-3 px-5 pt-5">
        <div>
          <h3 className="text-[15px] font-semibold">{title}</h3>
          {subtitle && <p className="text-xs text-muted mt-0.5">{subtitle}</p>}
        </div>
        {right}
      </header>
      <div className={bodyClassName}>{children}</div>
    </section>
  )
}