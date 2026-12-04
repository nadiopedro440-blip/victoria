import { useEffect, useState } from 'react'
import { Check, Minus, Save } from 'lucide-react'
import clsx from 'clsx'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import { supabase } from '@/lib/supabase'
import { definirParametro } from '@/lib/acoes'

const CAMPOS = [
  { chave: 'desvio_km', label: 'Desvio da rota', hint: 'Distância à rota autorizada, medida por GPS, a partir da qual gera alerta', unit: 'km', min: 0.5, max: 20, step: 0.5 },
  { chave: 'tolerancia_peso_pct', label: 'Carga em trânsito', hint: 'Diferença aceite entre o peso de referência e o medido pelo dispositivo', unit: '%', min: 0.5, max: 50, step: 0.5 },
  { chave: 'tolerancia_massa_pct', label: 'Massa nas pesagens', hint: 'Diferença aceite entre a pesagem de saída e as dos postos e do destino', unit: '%', min: 0.5, max: 20, step: 0.5 },
  { chave: 'limite_travagem_g', label: 'Travagem brusca', hint: 'Desaceleração a partir da qual gera alerta', unit: 'g', min: 0.2, max: 1.5, step: 0.05 },
  { chave: 'limite_inclinacao_graus', label: 'Tombamento', hint: 'Inclinação a partir da qual gera alerta crítico', unit: '°', min: 15, max: 80, step: 5 },
  { chave: 'paragem_max_min', label: 'Paragem não prevista', hint: 'Tempo parado fora de um ponto previsto', unit: 'min', min: 5, max: 120, step: 5 },
  { chave: 'limite_gas_lel', label: 'Vapores', hint: 'Percentagem do limite inferior de explosividade', unit: '% LEL', min: 5, max: 50, step: 5 },
]

type V = boolean | 'demo'
const PERMISSOES = ['Ver', 'Criar operações', 'Autorizar partida', 'Fiscalizar no posto', 'Confirmar entrega', 'Tratar alertas', 'Pesar e selar', 'Cadastros', 'Auditoria', 'Consultar']
const MATRIZ: { perfil: string; v: V[] }[] = [
  { perfil: 'Administrador central', v: [true, true, 'demo', 'demo', 'demo', true, 'demo', true, true, true] },
  { perfil: 'Entidade reguladora', v: [true, false, false, false, false, true, false, false, true, true] },
  { perfil: 'Operador da central', v: [true, true, true, false, true, true, false, false, false, false] },
  { perfil: 'Transportadora (só os seus dados)', v: [true, true, false, false, false, false, false, false, false, false] },
  { perfil: 'Fiscal (IRDP e Polícia Nacional)', v: [true, false, false, true, true, false, true, false, false, false] },
  { perfil: 'Instalação (origem/destino)', v: [true, false, false, false, false, false, true, false, false, false] },
  { perfil: 'Polícia Nacional / ANTT', v: [false, false, false, false, false, false, false, false, false, true] },
]

export default function Configuracoes() {
  const [base, setBase] = useState<Record<string, number>>({})
  const [cfg, setCfg] = useState<Record<string, number>>({})
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [a, setA] = useState(false)

  useEffect(() => {
    void supabase.from('parametros').select('chave, valor').then(({ data }) => {
      const m: Record<string, number> = {}
      for (const r of (data ?? []) as { chave: string; valor: number }[]) m[r.chave] = Number(r.valor)
      setBase(m)
      setCfg(m)
    })
  }, [])

  const guardar = async () => {
    setA(true)
    setMsg(null)
    for (const k of Object.keys(cfg)) {
      if (k === 'separacao_funcoes' || cfg[k] === base[k]) continue
      const r = await definirParametro(k, cfg[k] ?? 0)
      if (!r.ok) { setA(false); setMsg({ ok: false, t: `${k}: ${r.erro ?? 'não foi possível guardar'}` }); return }
    }
    setBase(cfg)
    setA(false)
    setMsg({ ok: true, t: 'Guardado. Cada alteração ficou na auditoria.' })
  }

  const producao = base.separacao_funcoes === 1

  return (
    <>
      <PageHeader
        title="Configurações"
        subtitle="Tolerâncias e limites dos alertas. Valores guardados na base de dados e alterados só pelo administrador."
        actions={<button className="btn btn-primary" disabled={a} onClick={() => void guardar()}><Save className="size-4" /> Guardar alterações</button>}
      />
      {msg && <div className={clsx('mb-4 rounded-lg border px-3.5 py-2.5 text-sm', msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}

      <div className="grid gap-4 xl:grid-cols-2">
        <Section title="Tolerâncias e limites" subtitle="Acima destes valores o sistema gera alerta para verificação fiscal" bodyClassName="px-5 pb-2">
          {CAMPOS.map((c) => (
            <div key={c.chave} className="py-4 border-b border-line/70 last:border-0">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-[13.5px] font-semibold">{c.label}</div>
                  <div className="text-xs text-muted mt-0.5">{c.hint}</div>
                </div>
                <div className="font-mono text-[13px] font-semibold tnum text-brand shrink-0">{String(cfg[c.chave] ?? '—').replace('.', ',')} {c.unit}</div>
              </div>
              <input type="range" min={c.min} max={c.max} step={c.step} value={cfg[c.chave] ?? c.min}
                onChange={(e) => setCfg((x) => ({ ...x, [c.chave]: Number(e.target.value) }))} className="mt-3 w-full accent-brand" />
            </div>
          ))}
        </Section>

        <Section title="Regras de operação" subtitle="Comportamento do sistema" bodyClassName="px-5 pb-2">
          <div className="py-4 border-b border-line/70 flex items-center justify-between gap-4">
            <div>
              <div className="text-[13.5px] font-semibold">Parar o camião no desvio</div>
              <div className="text-xs text-muted mt-0.5">Ao ler um ponto fora da rota, o camião fica parado até autorização do fiscal</div>
            </div>
            <button role="switch" aria-checked={cfg.parar_no_desvio === 1} onClick={() => setCfg((x) => ({ ...x, parar_no_desvio: x.parar_no_desvio === 1 ? 0 : 1 }))}
              className={clsx('relative h-6 w-11 shrink-0 rounded-full transition-colors', cfg.parar_no_desvio === 1 ? 'bg-brand' : 'bg-line')}>
              <span className={clsx('absolute top-0.5 size-5 rounded-full bg-white transition-all', cfg.parar_no_desvio === 1 ? 'left-[22px]' : 'left-0.5')} />
            </button>
          </div>
          <div className="py-4">
            <div className="text-[13.5px] font-semibold">Modo de funcionamento</div>
            <div className="mt-1 flex items-center gap-2 text-sm">
              <span className={clsx('badge', producao ? 'badge-ok' : 'badge-warn')}>{producao ? 'Produção' : 'Demonstração'}</span>
              <span className="text-xs text-muted">{producao ? 'O administrador não opera nem fiscaliza.' : 'O administrador também pode operar e fiscalizar.'}</span>
            </div>
            <p className="mt-2 text-xs text-muted">Este modo só se altera directamente na base de dados, para que ninguém na plataforma o consiga desligar.</p>
          </div>
        </Section>
      </div>

      <Section className="mt-4" title="Perfis e permissões" subtitle="O que cada perfil pode fazer (aplicado no servidor)" bodyClassName="p-0 mt-4">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-y border-line">
                <th className="px-5 py-2.5">Perfil</th>
                {PERMISSOES.map((p) => <th key={p} className="px-3 py-2.5 text-center">{p}</th>)}
              </tr>
            </thead>
            <tbody>
              {MATRIZ.map((m) => (
                <tr key={m.perfil} className="border-b border-line/70 last:border-0">
                  <td className="px-5 py-2.5 font-semibold">{m.perfil}</td>
                  {m.v.map((v, i) => (
                    <td key={i} className="px-3 py-2.5 text-center">
                      {v === true ? <Check className="size-4 text-ok inline" /> : v === 'demo' ? <span className="text-[11px] text-warn">demo</span> : <Minus className="size-4 text-muted/50 inline" />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="px-5 py-3 text-xs text-muted">“demo”: só no modo de demonstração.</p>
      </Section>
    </>
  )
}