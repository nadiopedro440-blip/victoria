import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent as TeclaReact } from 'react'
import { useNavigate } from 'react-router-dom'
import { CornerDownLeft, LogOut, Route as RouteIcon, Search, Smartphone, type LucideIcon } from 'lucide-react'
import clsx from 'clsx'
import { ALL_ITEMS } from '@/lib/nav'
import { podeAceder, useAuth } from '@/lib/auth'
import { operacoes } from '@/data/mock'

interface Cmd {
  id: string
  grupo: string
  titulo: string
  detalhe?: string
  icon: LucideIcon
  busca: string
  executar: () => void
}

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export default function CommandPalette() {
  const { user, logout } = useAuth()
  const nav = useNavigate()
  const [aberto, setAberto] = useState(false)
  const [q, setQ] = useState('')
  const [idx, setIdx] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const perfil = user?.perfil

  useEffect(() => {
    const abrir = () => {
      setQ('')
      setIdx(0)
      setAberto(true)
    }
    const tecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setQ('')
        setIdx(0)
        setAberto((v) => !v)
      } else if (e.key === 'Escape') {
        setAberto(false)
      }
    }
    window.addEventListener('keydown', tecla)
    window.addEventListener('v360:paleta', abrir)
    return () => {
      window.removeEventListener('keydown', tecla)
      window.removeEventListener('v360:paleta', abrir)
    }
  }, [])

  useEffect(() => {
    if (aberto) inputRef.current?.focus()
  }, [aberto])

  const cmds = useMemo<Cmd[]>(() => {
    if (!perfil) return []
    const ir = (to: string) => () => nav(to)

    const paginas: Cmd[] = ALL_ITEMS.filter((i) => podeAceder(perfil, i.to)).map((i) => ({
      id: `p${i.to}`,
      grupo: 'Páginas',
      titulo: i.label,
      detalhe: i.description,
      icon: i.icon,
      busca: `${i.label} ${i.description}`,
      executar: ir(i.to),
    }))

    const ops: Cmd[] = podeAceder(perfil, '/operacoes')
      ? operacoes.map((o) => ({
          id: `o${o.id}`,
          grupo: 'Operações',
          titulo: o.matricula,
          detalhe: `${o.id} · ${o.transportadora} · ${o.motorista}`,
          icon: RouteIcon,
          busca: `${o.matricula} ${o.id} ${o.transportadora} ${o.motorista} ${o.origem} ${o.destino}`,
          executar: ir(`/operacoes/${o.id}`),
        }))
      : []

    const acoes: Cmd[] = []
    if (podeAceder(perfil, '/fiscal')) {
      acoes.push({
        id: 'a-movel',
        grupo: 'Acções',
        titulo: 'Abrir vista móvel do Fiscal',
        icon: Smartphone,
        busca: 'vista móvel fiscal telemóvel',
        executar: ir('/fiscal'),
      })
    }
    acoes.push({ id: 'a-sair', grupo: 'Acções', titulo: 'Terminar sessão', icon: LogOut, busca: 'sair terminar sessão logout', executar: logout })

    return [...paginas, ...ops, ...acoes]
  }, [perfil, nav, logout])

  const resultados = useMemo(() => {
    const s = norm(q.trim())
    const lista = s
      ? cmds.filter((c) => norm(`${c.titulo} ${c.busca}`).includes(s))
      : cmds.filter((c) => c.grupo !== 'Operações')
    return lista.slice(0, 30)
  }, [cmds, q])

  const ativo = Math.min(idx, Math.max(resultados.length - 1, 0))

  useEffect(() => {
    if (!aberto) return
    document.querySelector('[data-ativo="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [ativo, aberto, resultados])

  const fechar = () => setAberto(false)
  const abrirItem = (c: Cmd) => {
    fechar()
    c.executar()
  }

  const aoTeclar = (e: TeclaReact<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setIdx(Math.min(ativo + 1, resultados.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setIdx(Math.max(ativo - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const c = resultados[ativo]
      if (c) abrirItem(c)
    }
  }

  if (!aberto || !perfil) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[14vh]" role="dialog" aria-modal="true" aria-label="Pesquisa rápida">
      <div className="absolute inset-0 bg-ink/40 ui-fade" onClick={fechar} />
      <div className="relative card w-full max-w-xl overflow-hidden ui-pop">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-line">
          <Search className="size-4 text-brand shrink-0" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setIdx(0)
            }}
            onKeyDown={aoTeclar}
            placeholder="Pesquisar páginas, matrículas, operações…"
            className="bg-transparent outline-none w-full text-[14px] text-ink placeholder:text-muted"
          />
          <span className="kbd">Esc</span>
        </div>

        <ul className="max-h-[52vh] overflow-y-auto p-2">
          {resultados.length === 0 && <li className="px-3 py-8 text-center text-[13px] text-muted">Sem resultados para esta pesquisa.</li>}
          {resultados.map((c, i) => (
            <Fragment key={c.id}>
              {(i === 0 || resultados[i - 1].grupo !== c.grupo) && (
                <li className="px-3 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">{c.grupo}</li>
              )}
              <li>
                <button
                  type="button"
                  data-ativo={i === ativo}
                  onMouseEnter={() => setIdx(i)}
                  onClick={() => abrirItem(c)}
                  className={clsx(
                    'w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors',
                    i === ativo ? 'bg-brand/15' : 'hover:bg-ink/[0.04]',
                  )}
                >
                  <span
                    className={clsx(
                      'size-8 shrink-0 rounded-lg grid place-items-center border',
                      i === ativo ? 'bg-brand text-white border-transparent' : 'bg-elevated border-line text-brand',
                    )}
                  >
                    <c.icon className="size-4" strokeWidth={1.9} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] font-semibold truncate">{c.titulo}</span>
                    {c.detalhe && <span className="block text-xs text-muted truncate">{c.detalhe}</span>}
                  </span>
                  {i === ativo && <CornerDownLeft className="size-4 text-muted shrink-0" />}
                </button>
              </li>
            </Fragment>
          ))}
        </ul>

        <div className="flex items-center gap-4 border-t border-line px-4 py-2.5 text-[11px] text-muted">
          <span className="flex items-center gap-1.5"><span className="kbd">↑↓</span> navegar</span>
          <span className="flex items-center gap-1.5"><span className="kbd">↵</span> abrir</span>
          <span className="ml-auto">Ctrl K para abrir ou fechar</span>
        </div>
      </div>
    </div>
  )
}