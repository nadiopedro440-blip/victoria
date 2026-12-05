import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell } from 'lucide-react'
import clsx from 'clsx'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth'
import { carregarDados } from '@/lib/dados'

interface Item { id: number; tipo: string; titulo: string; detalhe: string | null; operacao: string | null; criado_em: string; nova: boolean }
interface Res { nao_lidas: number; itens: Item[] }

const quando = (s: string) =>
  new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date(s))

export default function NotificacoesSino() {
  const { user } = useAuth()
  const ativo = user ? ['admin', 'regulador', 'transportadora'].includes(user.perfil) : false
  const [d, setD] = useState<Res>({ nao_lidas: 0, itens: [] })
  const [aberto, setAberto] = useState(false)
  const anterior = useRef<number | null>(null)

  const ler = useCallback(async () => {
    const { data, error } = await supabase.rpc('minhas_notificacoes')
    if (error || !data) return
    const r = data as Res
    if (anterior.current !== null && r.nao_lidas > anterior.current) void carregarDados(true)
    anterior.current = r.nao_lidas
    setD(r)
  }, [])

  useEffect(() => {
    if (!ativo) return
    void ler()
    const t = window.setInterval(() => void ler(), 15000)
    return () => window.clearInterval(t)
  }, [ativo, ler])

  if (!ativo) return null

  const abrir = async () => {
    const vai = !aberto
    setAberto(vai)
    if (vai && d.nao_lidas > 0) {
      await supabase.rpc('marcar_notificacoes_vistas')
      anterior.current = 0
      setD((x) => ({ ...x, nao_lidas: 0 }))
    }
  }

  return (
    <div className="relative">
      <button type="button" className="btn !px-2.5 !py-1.5 relative" onClick={() => void abrir()} aria-label="Notificações" title="Notificações">
        <Bell className="size-4" />
        {d.nao_lidas > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-danger text-white text-[10.5px] font-semibold grid place-items-center tnum">{d.nao_lidas > 9 ? '9+' : d.nao_lidas}</span>
        )}
      </button>
      {aberto && (
        <div className="absolute right-0 mt-2 w-80 card z-30 max-h-96 overflow-auto shadow-lg">
          <div className="px-4 py-2.5 border-b border-line text-[13px] font-semibold">Notificações</div>
          {d.itens.length === 0 && <div className="px-4 py-6 text-[13px] text-muted text-center">Sem notificações.</div>}
          <ul>
            {d.itens.map((n) => (
              <li key={n.id} className={clsx('border-t border-line/70 first:border-0', n.nova && 'bg-brand/5')}>
                <Link to={n.operacao ? `/operacoes/${n.operacao}` : '/'} onClick={() => setAberto(false)} className="block px-4 py-3 hover:bg-ink/[0.04]">
                  <div className="text-[13px] font-semibold">{n.titulo}</div>
                  {n.detalhe && <div className="mt-0.5 text-xs text-muted">{n.detalhe}</div>}
                  <div className="mt-1 text-[11px] text-muted">{quando(n.criado_em)}</div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}