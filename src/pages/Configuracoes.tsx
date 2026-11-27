import { useState } from 'react'
import { Check, Minus, Save } from 'lucide-react'
import clsx from 'clsx'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'

const PADRAO = {
  desvioKm: 3,
  semComunicacaoMin: 15,
  toleranciaPct: 0.5,
  raioPostoM: 300,
  posicaoS: 30,
  pin: true,
  offline: true,
  semValidacao: true,
  ia: false,
}
type Cfg = typeof PADRAO

function carregar(): Cfg {
  try {
    const s = localStorage.getItem('v360_cfg')
    return s ? { ...PADRAO, ...JSON.parse(s) } : PADRAO
  } catch {
    return PADRAO
  }
}

function Slider({ label, hint, value, min, max, step, unit, onChange }: {
  label: string; hint: string; value: number; min: number; max: number; step: number; unit: string; onChange: (v: number) => void
}) {
  return (
    <div className="py-4 border-b border-line/70 last:border-0">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-[13.5px] font-semibold">{label}</div>
          <div className="text-xs text-muted mt-0.5">{hint}</div>
        </div>
        <div className="font-mono text-[13px] font-semibold tnum text-brand shrink-0">{String(value).replace('.', ',')} {unit}</div>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-3 w-full accent-brand"
      />
    </div>
  )
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="py-4 border-b border-line/70 last:border-0 flex items-center justify-between gap-4">
      <div>
        <div className="text-[13.5px] font-semibold">{label}</div>
        <div className="text-xs text-muted mt-0.5">{hint}</div>
      </div>
      <button
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={clsx('relative h-6 w-11 shrink-0 rounded-full transition-colors', checked ? 'bg-brand' : 'bg-line')}
      >
        <span className={clsx('absolute top-0.5 size-5 rounded-full bg-white transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
      </button>
    </div>
  )
}

const PERMISSOES = ['Ver operações', 'Criar operações', 'Fiscalizar', 'Autorizar continuidade', 'Gerir cadastros', 'Ver auditoria']
const MATRIZ: { perfil: string; valores: boolean[] }[] = [
  { perfil: 'Administrador central', valores: [true, true, true, true, true, true] },
  { perfil: 'Entidade reguladora', valores: [true, false, true, true, false, true] },
  { perfil: 'Operador da central', valores: [true, false, false, false, false, false] },
  { perfil: 'Transportadora', valores: [true, true, false, false, false, false] },
  { perfil: 'Fiscal', valores: [true, false, true, true, false, false] },
  { perfil: 'Instalação origem/destino', valores: [true, false, false, false, false, false] },
]

export default function Configuracoes() {
  const [cfg, setCfg] = useState<Cfg>(carregar)
  const [guardado, setGuardado] = useState(false)
  const set = <K extends keyof Cfg>(k: K, v: Cfg[K]) => setCfg((c) => ({ ...c, [k]: v }))

  const guardar = () => {
    try {
      localStorage.setItem('v360_cfg', JSON.stringify(cfg))
    } catch {
      /* ignorar */
    }
    setGuardado(true)
    setTimeout(() => setGuardado(false), 2500)
  }

  return (
    <>
      <PageHeader
        title="Configurações"
        subtitle="Tolerâncias, regras de segurança e permissões por perfil. Nesta fase de demonstração, os valores ficam guardados no browser."
        actions={
          <button className="btn btn-primary" onClick={guardar}>
            {guardado ? <Check className="size-4" /> : <Save className="size-4" />}
            {guardado ? 'Guardado' : 'Guardar alterações'}
          </button>
        }
      />

      <div className="grid gap-4 xl:grid-cols-2">
        <Section title="Tolerâncias e limites" subtitle="Parâmetros do motor de conciliação" bodyClassName="px-5 pb-2">
          <Slider label="Desvio máximo do percurso" hint="Acima deste valor gera alerta de desvio" value={cfg.desvioKm} min={0.5} max={10} step={0.5} unit="km" onChange={(v) => set('desvioKm', v)} />
          <Slider label="Tempo sem comunicação" hint="Acima deste valor a viatura fica sem comunicação" value={cfg.semComunicacaoMin} min={5} max={60} step={5} unit="min" onChange={(v) => set('semComunicacaoMin', v)} />
          <Slider label="Tolerância de carga" hint="Diferença aceitável entre carregado e recebido" value={cfg.toleranciaPct} min={0.1} max={2} step={0.1} unit="%" onChange={(v) => set('toleranciaPct', v)} />
          <Slider label="Raio de validação do posto" hint="Distância para detectar a viatura num posto" value={cfg.raioPostoM} min={50} max={1000} step={50} unit="m" onChange={(v) => set('raioPostoM', v)} />
          <Slider label="Frequência de posição" hint="Intervalo de envio da localização pelo equipamento" value={cfg.posicaoS} min={5} max={120} step={5} unit="s" onChange={(v) => set('posicaoS', v)} />
        </Section>

        <Section title="Regras de segurança e operação" subtitle="Comportamento do sistema" bodyClassName="px-5 pb-2">
          <Toggle label="PIN obrigatório para autorizar" hint="Cada autorização exige autenticação individual do fiscal" checked={cfg.pin} onChange={(v) => set('pin', v)} />
          <Toggle label="Fiscalização offline limitada" hint="Permite consultar dados locais e guardar registos sem ligação" checked={cfg.offline} onChange={(v) => set('offline', v)} />
          <Toggle label="Ocorrência em passagem sem validação" hint="Abre ocorrência quando o camião ultrapassa um posto obrigatório" checked={cfg.semValidacao} onChange={(v) => set('semValidacao', v)} />
          <Toggle label="Classificação de risco assistida por IA" hint="Fase avançada. A decisão final continua a ser do fiscal ou da autoridade" checked={cfg.ia} onChange={(v) => set('ia', v)} />
        </Section>
      </div>

      <Section className="mt-4" title="Perfis e permissões" subtitle="Controlo de acesso por função" bodyClassName="p-0 mt-4">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="text-xs text-muted border-y border-line">
                <th className="font-medium px-5 py-3">Perfil</th>
                {PERMISSOES.map((p) => <th key={p} className="font-medium px-3 py-3 text-center">{p}</th>)}
              </tr>
            </thead>
            <tbody>
              {MATRIZ.map((m) => (
                <tr key={m.perfil} className="border-b border-line/70 last:border-0">
                  <td className="px-5 py-3 font-semibold">{m.perfil}</td>
                  {m.valores.map((v, i) => (
                    <td key={i} className="px-3 py-3 text-center">
                      {v ? <Check className="size-4 text-ok inline" /> : <Minus className="size-4 text-muted/50 inline" />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  )
}