import { useEffect, useState } from 'react'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import EstadoVazio from '@/components/ui/EstadoVazio'
import DataTable, { type Column } from '@/components/ui/DataTable'
import { operacoes } from '@/data/mock'
import { useDados } from '@/lib/dados'
import { useAuth } from '@/lib/auth'
import { supabase } from '@/lib/supabase'
import { registarPesagem } from '@/lib/acoes'

interface Pesagem { id: string; tipo: string; local_nome: string; peso_kg: number; criado_em: string }
const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]'
const ROTULO: Record<string, string> = { saida: 'Saída (terminal)', posto: 'Posto de controlo', destino: 'Destino' }
const ESTADOS: Record<string, string[]> = {
  saida: ['autorizada'],
  posto: ['em_transito', 'em_fiscalizacao', 'com_anomalia', 'retida'],
  destino: ['em_descarga'],
}
const hora = (ts: string) =>
  new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date(ts))

export default function Pesagens() {
  useDados()
  const { user } = useAuth()
  const perfil = user?.perfil
  const permitidos = perfil === 'admin' ? ['saida', 'posto', 'destino'] : perfil === 'instalacao' ? ['saida', 'destino'] : perfil === 'fiscal' ? ['saida', 'posto', 'destino'] : []
  const [tipo, setTipo] = useState(permitidos[0] ?? 'saida')
  const [opSel, setOpSel] = useState('')
  const [peso, setPeso] = useState('')
  const [local, setLocal] = useState('')
  const [obs, setObs] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [aEnviar, setAEnviar] = useState(false)
  const [lista, setLista] = useState<Pesagem[]>([])
  const [n, setN] = useState(0)

  const opcoes = operacoes.filter((o) => (ESTADOS[tipo] ?? []).includes(o.estado))
  const op = opcoes.some((o) => o.id === opSel) ? opSel : (opcoes[0]?.id ?? '')

  useEffect(() => {
    if (!op) { setLista([]); return }
    let vivo = true
    void supabase.from('pesagens').select('id, tipo, local_nome, peso_kg, criado_em').eq('operacao_id', op).order('criado_em')
      .then(({ data }) => { if (vivo) setLista((data ?? []) as Pesagem[]) })
    return () => { vivo = false }
  }, [op, n])

  const enviar = async () => {
    const kg = Number(peso.replace(',', '.'))
    if (!op) { setMsg({ ok: false, t: 'Não há operações neste estado.' }); return }
    if (!(kg > 0)) { setMsg({ ok: false, t: 'Indique o peso em quilogramas.' }); return }
    setAEnviar(true)
    setMsg(null)
    const r = await registarPesagem({ operacao: op, tipo, local, peso: kg, obs })
    setAEnviar(false)
    if (!r.ok) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível registar a pesagem.' }); return }
    setMsg({ ok: true, t: r.dados?.alerta ? `Pesagem registada. Diferença de ${r.dados.diferenca_pct}% face à saída: alerta aberto para verificação.` : 'Pesagem registada.' })
    setPeso('')
    setObs('')
    setN((x) => x + 1)
  }

  const colunas: Column<Pesagem>[] = [
    { header: 'Hora', cell: (p) => <span className="text-muted">{hora(p.criado_em)}</span> },
    { header: 'Tipo', cell: (p) => ROTULO[p.tipo] ?? p.tipo },
    { header: 'Local', cell: (p) => p.local_nome },
    { header: 'Peso (kg)', className: 'text-right', cell: (p) => <span className="tnum font-semibold">{Number(p.peso_kg).toLocaleString('pt-PT')}</span> },
  ]

  if (permitidos.length === 0) {
    return (<><PageHeader title="Pesagens" /><section className="card"><EstadoVazio titulo="Sem permissão" texto="O seu perfil não regista pesagens." /></section></>)
  }

  return (
    <>
      <PageHeader title="Pesagens" subtitle="O peso à saída do terminal é a referência. As pesagens nos postos e no destino são comparadas com ela." />
      <div className="grid gap-4 xl:grid-cols-2">
        <Section title="Nova pesagem" subtitle="Peso bruto do veículo, em quilogramas">
          <div className="grid gap-4 sm:grid-cols-2">
            {permitidos.length > 1 && (
              <label className="block">
                <span className="text-xs text-muted">Tipo *</span>
                <select className={campo} value={tipo} onChange={(e) => { setTipo(e.target.value); setMsg(null) }}>
                  {permitidos.map((p) => <option key={p} value={p}>{ROTULO[p]}</option>)}
                </select>
              </label>
            )}
            <label className="block">
              <span className="text-xs text-muted">Operação *</span>
              <select className={campo} value={op} onChange={(e) => setOpSel(e.target.value)}>
                {opcoes.length === 0 && <option value="">Nenhuma operação neste estado</option>}
                {opcoes.map((o) => <option key={o.id} value={o.id}>{o.id} · {o.matricula}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-xs text-muted">Peso (kg) *</span>
              <input className={campo} inputMode="decimal" value={peso} onChange={(e) => setPeso(e.target.value)} />
            </label>
            <label className="block">
              <span className="text-xs text-muted">Local (opcional)</span>
              <input className={campo} value={local} onChange={(e) => setLocal(e.target.value)} placeholder="O posto ou a instalação é preenchido sozinho" />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs text-muted">Observações</span>
              <input className={campo} value={obs} onChange={(e) => setObs(e.target.value)} />
            </label>
          </div>
          {msg && <div className={'mt-4 rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
          <div className="mt-5"><button className="btn btn-primary" disabled={aEnviar} onClick={() => void enviar()}>Registar pesagem</button></div>
        </Section>

        <Section title="Pesagens da operação" subtitle={op || 'Seleccione uma operação'} bodyClassName="p-0">
          <DataTable rows={lista} columns={colunas} getKey={(p) => p.id} empty="Ainda sem pesagens nesta operação" />
        </Section>
      </div>
    </>
  )
}