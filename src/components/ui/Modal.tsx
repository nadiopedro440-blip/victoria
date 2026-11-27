import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
}

export default function Modal({ open, onClose, title, children, footer }: Props) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-ink/40" onClick={onClose} />
      <div className="relative card w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden">
        <header className="flex items-start justify-between gap-4 px-6 py-4 border-b border-line">
          <h3 className="text-[15px] font-bold leading-snug">{title}</h3>
          <button onClick={onClose} className="text-muted hover:text-ink" aria-label="Fechar"><X className="size-5" /></button>
        </header>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {footer && <footer className="flex justify-end gap-2 px-6 py-4 border-t border-line">{footer}</footer>}
      </div>
    </div>
  )
}