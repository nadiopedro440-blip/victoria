import { useEffect, useState } from 'react'
import { Printer } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import DataTable, { type Column } from '@/components/ui/DataTable'
import QrOperacao from '@/components/QrOperacao'
import { operacoes } from '@/data/mock'
import { useDados } from '@/lib/dados'
import { useAuth } from '@/lib/auth'
import { supabase } from '@/lib/supabase'
import { aplicarSelos } from '@/lib/acoes'

interface SeloRow { codigo: string; ponto: string; estado: string; verificado_em: string | null; verificado_posto: string | null }
const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]'
const hora = (ts: string | null) =>
  ts ? new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date(ts)) : '—'

export default function Selos() {
  useDados()
  const { user } = useAuth()
  const podeAplicar = user?.perfil === 'fiscal' || user?.perfil === 'admin'
  const aguardam = operacoes.filter((o) => o.estado === 'autorizada')
  const [opA, setOpA] = useState('')
  const alvo = aguardam.some((o) => o.id === opA) ? opA : (aguardam[0]?.id ?? '')
  const [pontos, setPontos] = useState('Tampa 1, Tampa 2, Tampa 3, Válvula de descarga')
  const [gerados, setGerados] = useState<{ codigo: string; ponto: string }[]>([])
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [aEnviar, setAEnviar] = useState(false)
  const [opV, setOpV] = useState('')
  const ver = operacoes.some((o) => o.id === opV) ? opV : (operacoes[0]?.id ?? '')
  const [lista, setLista] = useState<SeloRow[]>([])
  const [n, setN] = useState(0)

  useEffect(() => {
    if (!ver) { setLista([]); return }
    let vivo = true
    void supabase.from('selos').select('codigo, ponto, estado, verificado_em, verificado_posto').eq('operacao_id', ver).order('ponto')
      .then(({ data }) => { if (vivo) setLista((data ?? []) as SeloRow[]) })
    return () => { vivo = false }
  }, [ver, n])

  const aplicar = async () => {
    if (!alvo) { setMsg({ ok: false, t: 'Não há operações a aguardar partida.' }); return }
    setAEnviar(true)
    setMsg(null)
    const r = await aplicarSelos({ operacao: alvo, pontos })
    setAEnviar(false)
    if (!r.ok) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível aplicar os selos.' }); return }
    setGerados(r.dados ?? [])
    setMsg({ ok: true, t: 'Selos criados. Imprima as etiquetas e cole uma em cada ponto.' })
    setOpV(alvo)
    setN((x) => x + 1)
  }

  const colunas: Column<SeloRow>[] = [
    { header: 'Ponto', cell: (s) => <span className="font-medium">{s.ponto}</span> },
    { header: 'Código', cell: (s) => <span className="font-mono text-[12px] text-muted">{s.codigo}</span> },
    { header: 'Estado', cell: (s) => <Tag tom={s.estado === 'intacto' ? 'ok' : s.estado === 'violado' ? 'danger' : 'neutral'}>{s.estado === 'aplicado' ? 'Por verificar' : s.estado === 'intacto' ? 'Intacto' : 'Violado'}</Tag> },
    { header: 'Verificado', cell: (s) => <span className="text-muted">{hora(s.verificado_em)}{s.verificado_posto ? ` · ${s.verificado_posto}` : ''}</span> },
  ]

  return (
    <>
      <PageHeader title="Selos QR" subtitle="Etiquetas adesivas que se destroem ao abrir, uma por tampa e válvula. O fiscal lê cada uma no posto." />
      {podeAplicar && (
        <Section className="mb-4" title="Aplicar selos" subtitle="Antes da partida, nas suas operações. Os fiscais só leem os selos no posto.">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs text-muted">Operação *</span>
              <select className={campo} value={alvo} onChange={(e) => setOpA(e.target.value)}>
                {aguardam.length === 0 && <option value="">Nenhuma operação a aguardar partida</option>}
                {aguardam.map((o) => <option key={o.id} value={o.id}>{o.id} · {o.matricula}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-xs text-muted">Pontos a selar, separados por vírgula *</span>
              <input className={campo} value={pontos} onChange={(e) => setPontos(e.target.value)} />
            </label>
          </div>
          {msg && <div className={'mt-4 rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
          <div className="mt-5 flex gap-2">
            <button className="btn btn-primary" disabled={aEnviar} onClick={() => void aplicar()}>Gerar selos</button>
            {gerados.length > 0 && <button className="btn" onClick={() => window.print()}><Printer className="size-4" /> Imprimir etiquetas</button>}
          </div>
          {gerados.length > 0 && (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {gerados.map((s) => (
                <div key={s.codigo} className="rounded-lg border border-line p-3 text-center">
                  <div className="flex justify-center"><QrOperacao valor={s.codigo} tamanho={110} /></div>
                  <div className="mt-2 text-[13px] font-semibold">{s.ponto}</div>
                  <div className="font-mono text-[10.5px] text-muted">{s.codigo}</div>
                </div>
              ))}
            </div>
          )}
        </Section>
      )}

      <Section title="Selos da operação" subtitle="Estado de cada selo, lido pelos fiscais" bodyClassName="p-0">
        <div className="px-5 py-3 border-b border-line">
          <select className={campo + ' max-w-sm'} value={ver} onChange={(e) => setOpV(e.target.value)}>
            {operacoes.length === 0 && <option value="">Sem operações</option>}
            {operacoes.map((o) => <option key={o.id} value={o.id}>{o.id} · {o.matricula}</option>)}
          </select>
        </div>
        <DataTable rows={lista} columns={colunas} getKey={(s) => s.codigo} empty="Esta operação ainda não tem selos" />
      </Section>
    </>
  )
}