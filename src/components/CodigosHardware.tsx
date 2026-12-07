import { useCallback, useEffect, useState } from 'react'
import { Copy } from 'lucide-react'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import EstadoVazio from '@/components/ui/EstadoVazio'
import { regenerarCodigoHardware, listarCodigosHardware, type CodigoHw } from '@/lib/acoes'
import { useAuth } from '@/lib/auth'

const dia = (s: string | null) =>
  s ? new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Africa/Luanda' }).format(new Date(s)) : ''

export default function CodigosHardware({ so }: { so: 'admin' | 'transportadora' }) {
  const { user } = useAuth()
  const ativo = user?.perfil === so
  const [lista, setLista] = useState<CodigoHw[]>([])
  const [pronto, setPronto] = useState(false)
  const [erro, setErro] = useState('')
  const [a, setA] = useState(false)
  const [confirmar, setConfirmar] = useState<string | null>(null)
  const [copiado, setCopiado] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    const r = await listarCodigosHardware()
    if (!r.ok) { setErro(r.erro ?? 'Não foi possível carregar os códigos.'); setPronto(true); return }
    setErro(''); setLista(r.dados ?? []); setPronto(true)
  }, [])

  useEffect(() => { if (ativo) void carregar() }, [ativo, carregar])

  if (!ativo) return null

  const gerar = async (r: CodigoHw) => {
    if (r.estado === 'valido' && confirmar !== r.matricula) { setConfirmar(r.matricula); return }
    setA(true); setConfirmar(null); setErro('')
    const x = await regenerarCodigoHardware(r.matricula)
    setA(false)
    if (!x.ok) { setErro(x.erro ?? 'Não foi possível gerar o código.'); return }
    await carregar()
  }

  const copiar = async (m: string, c: string) => {
    try {
      await navigator.clipboard.writeText(c)
      setCopiado(m)
      setTimeout(() => setCopiado((v) => (v === m ? null : v)), 2000)
    } catch { /* sem permissão para copiar */ }
  }

  const estado = (r: CodigoHw) => {
    if (r.estado === 'valido' && r.codigo) {
      const c = r.codigo
      return (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[16px] font-semibold tracking-wider tnum">{c}</span>
          <button className="btn !py-1 !px-2 text-xs" onClick={() => void copiar(r.matricula, c)}>
            <Copy className="size-3.5" /> {copiado === r.matricula ? 'Copiado' : 'Copiar'}
          </button>
          <span className="text-xs text-muted">válido até {dia(r.expira_em)}</span>
        </div>
      )
    }
    if (r.estado === 'valido') return <span className="text-muted">Código gerado antes desta função: não pode ser mostrado. Gere um novo.</span>
    if (r.estado === 'usado') return <span className="flex items-center gap-2"><Tag tom="ok">Associada</Tag><span className="text-xs text-muted">em {dia(r.usado_em)}</span></span>
    if (r.estado === 'expirado') return <span className="flex items-center gap-2"><Tag tom="danger">Expirado</Tag>{r.associada && <Tag tom="ok">Unidade associada</Tag>}</span>
    return <Tag tom="neutral">Sem código</Tag>
  }

  return (
    <Section className="mt-4 mb-4" title="Códigos de hardware" subtitle="O código que se introduz na unidade para a associar à viatura. Fica visível até ser usado ou expirar." bodyClassName="p-0">
      {erro && <div className="m-5 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">{erro}</div>}
      {pronto && lista.length === 0 && !erro && <div className="p-5"><EstadoVazio titulo="Sem viaturas com hardware" texto="Aparecem aqui depois de registar uma viatura." /></div>}
      <ul>
        {lista.map((r) => (
          <li key={r.matricula} className="flex flex-wrap items-center justify-between gap-3 border-t border-line/70 px-5 py-3.5 first:border-0">
            <div className="min-w-0">
              <div className="text-[13.5px] font-semibold">{r.matricula} <span className="font-mono text-[11px] font-normal text-muted">{r.dispositivo}</span></div>
              {so === 'admin' && r.transportadora && <div className="text-xs text-muted">{r.transportadora}</div>}
              <div className="mt-1 text-[13px]">{estado(r)}</div>
            </div>
            <div className="flex gap-2">
              {confirmar === r.matricula && <button className="btn !py-1.5 !px-2.5 text-xs" onClick={() => setConfirmar(null)}>Cancelar</button>}
              <button className="btn !py-1.5 !px-2.5 text-xs" disabled={a} onClick={() => void gerar(r)}>
                {confirmar === r.matricula ? 'Confirmar: o código atual deixa de valer' : 'Gerar novo código'}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  )
}