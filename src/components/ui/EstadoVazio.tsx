import { Link } from 'react-router-dom'
import { Inbox } from 'lucide-react'

export default function EstadoVazio({ titulo, texto, acao }: { titulo: string; texto?: string; acao?: { label: string; to: string } }) {
  return (
    <div className="flex flex-col items-center text-center px-6 py-12">
      <Inbox className="size-6 text-muted/70" strokeWidth={1.6} />
      <div className="mt-3 text-[14px] font-semibold">{titulo}</div>
      {texto && <p className="mt-1 max-w-sm text-[13px] text-muted">{texto}</p>}
      {acao && <Link to={acao.to} className="btn btn-primary mt-4">{acao.label}</Link>}
    </div>
  )
}