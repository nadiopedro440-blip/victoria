import type { ReactNode } from 'react'

export type Tom = 'ok' | 'warn' | 'danger' | 'info' | 'neutral'

export default function Tag({ tom = 'neutral', children }: { tom?: Tom; children: ReactNode }) {
  return <span className={`badge badge-${tom}`}>{children}</span>
}