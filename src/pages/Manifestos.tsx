import { useEffect, useState } from 'react'
import { FileCheck, Printer, ShieldCheck } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import Tag, { type Tom } from '@/components/ui/Tag'
import { operacoes, postos } from '@/data/mock'
import { motoristas, transportadoras, viaturas } from '@/data/cadastros'
import { sha256 } from '@/lib/hash'
import { litros } from '@/lib/format'

interface Corpo {
  operacao: string; transportadora: string; nif: string; matricula: string; chassis: string; dispositivo: string
  motorista: string; carta: string; combustivel: string; litros: number; origem: string; destino: string
  postos: string[]; emitidoEm: string
}
interface Manifesto { codigo: string; hash: string; corpo: Corpo }

const CHAVE = 'v360_manifestos'
const ler = (): Manifesto[] => {
  try {
    const s = localStorage.getItem(CHAVE)
    return s ? (JSON.parse(s) as Manifesto[]) : []
  } catch {
    return []
  }
}
const combustiveis = Array.from(new Set(operacoes.map((o) => o.combustivel)))
const locais = Array.from(new Set([...operacoes.map((o) => o.origem), ...operacoes.map((o) => o.destino)]))
const fmtData = (iso: string) =>
  new Intl.DateTimeFormat('pt-PT', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Luanda' }).format(new Date(iso))

export default function Manifestos() {
  const [lista, setLista] = useState<Manifesto[]>(ler)
  const [tId, setTId] = useState(transportadoras[0]?.id ?? '')
  const [mat, setMat] = useState('')
  const [mot, setMot] = useState('')
  const [comb, setComb] = useState(combustiveis[0] ?? 'Gasóleo')
  const [qtd, setQtd] = useState(20000)
  const [orig, setOrig] = useState(locais[0] ?? '')
  const [dest, setDest] = useState(locais[1] ?? locais[0] ?? '')
  const [pcs, setPcs] = useState<string[]>(postos.filter((p) => p.estado === 'ativo').map((p) => p.codigo))
  const [sel, setSel] = useState<string | null>(null)
  const [codigo, setCodigo] = useState('')
  const [res, setRes] = useState<{ tom: Tom; texto: string } | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(lista))
    } catch {
      /* ignorar */
    }
  }, [lista])

  const transp = transportadoras.find((t) => t.id === tId)
  const vs = viaturas.filter((v) => v.transportadora === transp?.nome)
  const ms = motoristas.filter((m) => m.transportadora === transp?.nome)
  const viatura = vs.find((v) => v.matricula === mat)
  const motorista = ms.find((m) => m.id === mot)

  const probs: { tom: 'danger' | 'warn'; texto: string }[] = []
  if (transp?.estado === 'suspensa') probs.push({ tom: 'danger', texto: 'Licença suspensa: a transportadora não pode emitir manifestos.' })
  if (transp?.estado === 'a_expirar') probs.push({ tom: 'warn', texto: 'Licença a expirar. Recomenda-se renovação.' })
  if (motorista?.estado === 'suspenso') probs.push({ tom: 'danger', texto: 'Motorista suspenso: não pode ser associado a operações.' })
  if (viatura && !viatura.dispositivo) probs.push({ tom: 'danger', texto: 'Viatura sem equipamento IoT associado. A operação não pode ser monitorizada.' })
  if (viatura && (qtd <= 0 || qtd > viatura.capacidade)) probs.push({ tom: 'danger', texto: `Quantidade inválida. A capacidade do tanque é ${litros(viatura.capacidade)}.` })
  if (orig === dest) probs.push({ tom: 'danger', texto: 'A origem e o destino não podem ser iguais.' })
  if (pcs.length === 0) probs.push({ tom: 'danger', texto: 'Defina pelo menos um posto de fiscalização obrigatório.' })
  const bloqueado = probs.some((p) => p.tom === 'danger') || !viatura || !motorista

  const emitir = async () => {
    if (bloqueado || !transp || !viatura || !motorista) return
    const corpo: Corpo = {
      operacao: `OP-2026-${String(420 + lista.length).padStart(4, '0')}`,
      transportadora: transp.nome, nif: transp.nif, matricula: viatura.matricula, chassis: viatura.chassis,
      dispositivo: viatura.dispositivo ?? '', motorista: motorista.nome, carta: motorista.carta,
      combustivel: comb, litros: qtd, origem: orig, destino: dest, postos: pcs, emitidoEm: new Date().toISOString(),
    }
    const hash = await sha256(JSON.stringify(corpo))
    const m: Manifesto = { codigo: `MAN-${hash.slice(0, 10).toUpperCase()}`, hash, corpo }
    setLista((l) => [m, ...l])
    setSel(m.codigo)
    setRes(null)
  }

  const verificar = async () => {
    const c = codigo.trim().toUpperCase()
    const m = lista.find((x) => x.codigo === c)
    if (!m) {
      setRes({ tom: 'danger', texto: 'Código não encontrado. O manifesto não foi emitido por este sistema.' })
      return
    }
    const h = await sha256(JSON.stringify(m.corpo))
    setRes(
      h === m.hash
        ? { tom: 'ok', texto: `Manifesto autêntico e íntegro. Emitido em ${fmtData(m.corpo.emitidoEm)}.` }
        : { tom: 'danger', texto: 'ADULTERADO: o conteúdo já não corresponde ao selo SHA-256 emitido.' },
    )
  }

  const adulterar = (c: string) => {
    setLista((l) => l.map((m) => (m.codigo === c ? { ...m, corpo: { ...m.corpo, litros: m.corpo.litros + 1000 } } : m)))
    setRes(null)
  }

  const doc = lista.find((m) => m.codigo === sel)
  const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px] outline-none focus:border-brand'

  return (
    <>
      <div className="no-print">
        <PageHeader
          title="Manifestos digitais"
          subtitle="Cada operação nasce com um manifesto validado e selado com SHA-256. A fiscalização pode confirmar a autenticidade pelo código."
        />

        <div className="grid gap-4 xl:grid-cols-3">
          <div className="xl:col-span-2 space-y-4">
            <Section title="Emitir manifesto" subtitle="Nova operação de transporte">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs text-muted">Transportadora</span>
                  <select className={campo} value={tId} onChange={(e) => { setTId(e.target.value); setMat(''); setMot('') }}>
                    {transportadoras.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs text-muted">Combustível</span>
                  <select className={campo} value={comb} onChange={(e) => setComb(e.target.value as typeof comb)}>
                    {combustiveis.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs text-muted">Viatura</span>
                  <select className={campo} value={mat} onChange={(e) => setMat(e.target.value)}>
                    <option value="">Seleccionar…</option>
                    {vs.map((v) => <option key={v.matricula} value={v.matricula}>{v.matricula} · {v.marca} {v.modelo}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs text-muted">Motorista</span>
                  <select className={campo} value={mot} onChange={(e) => setMot(e.target.value)}>
                    <option value="">Seleccionar…</option>
                    {ms.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs text-muted">Quantidade declarada (litros)</span>
                  <input type="number" className={campo + ' tnum'} value={qtd} onChange={(e) => setQtd(Number(e.target.value))} />
                </label>
                <div />
                <label className="block">
                  <span className="text-xs text-muted">Origem</span>
                  <select className={campo} value={orig} onChange={(e) => setOrig(e.target.value)}>
                    {locais.map((l) => <option key={l}>{l}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs text-muted">Destino</span>
                  <select className={campo} value={dest} onChange={(e) => setDest(e.target.value)}>
                    {locais.map((l) => <option key={l}>{l}</option>)}
                  </select>
                </label>
              </div>

              <div className="mt-5">
                <div className="text-xs text-muted mb-2">Postos de fiscalização obrigatórios</div>
                <div className="flex flex-wrap gap-2">
                  {postos.map((p) => {
                    const on = pcs.includes(p.codigo)
                    return (
                      <button
                        key={p.codigo}
                        type="button"
                        onClick={() => setPcs((l) => (on ? l.filter((c) => c !== p.codigo) : [...l, p.codigo]))}
                        className={'btn !py-1.5 ' + (on ? '!border-brand !text-brand' : '')}
                      >
                        {p.codigo} · {p.nome.replace('Posto de ', '').replace('Posto do ', '').replace('Posto da ', '')}
                      </button>
                    )
                  })}
                </div>
              </div>

              {probs.length > 0 && (
                <ul className="mt-5 space-y-2">
                  {probs.map((p, i) => (
                    <li key={i} className={p.tom === 'danger' ? 'rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-[13px] text-danger' : 'rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-[13px] text-warn'}>
                      {p.texto}
                    </li>
                  ))}
                </ul>
              )}

              <button className="btn btn-primary mt-6" disabled={bloqueado} onClick={emitir}>
                <FileCheck className="size-4" /> Emitir manifesto
              </button>
            </Section>
          </div>

          <div className="space-y-4">
            <Section title="Verificar autenticidade" subtitle="Introduza o código do manifesto">
              <input value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="MAN-XXXXXXXXXX" className={campo + ' font-mono uppercase'} />
              <button className="btn w-full justify-center mt-3" onClick={verificar}><ShieldCheck className="size-4" /> Verificar</button>
              {res && (
                <div className={res.tom === 'ok' ? 'mt-3 rounded-lg border border-ok/40 bg-ok/10 p-3 text-[13px] text-ok' : 'mt-3 rounded-lg border border-danger/40 bg-danger/10 p-3 text-[13px] text-danger'}>
                  {res.texto}
                </div>
              )}
            </Section>

            <Section title={`Manifestos emitidos (${lista.length})`} bodyClassName="px-5 pb-4 pt-3">
              <ul className="space-y-3">
                {lista.length === 0 && <li className="text-[13px] text-muted">Ainda sem manifestos. Emita o primeiro.</li>}
                {lista.map((m) => (
                  <li key={m.codigo} className="rounded-lg border border-line bg-elevated/50 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[12.5px] font-semibold">{m.codigo}</span>
                      <span className="plate !text-[11px] !py-0">{m.corpo.matricula}</span>
                    </div>
                    <div className="mt-1 text-[11.5px] text-muted">{m.corpo.operacao} · {litros(m.corpo.litros)} · {fmtData(m.corpo.emitidoEm)}</div>
                    <div className="mt-2 flex gap-2">
                      <button className="btn !py-1 !text-xs" onClick={() => setSel(m.codigo)}>Abrir</button>
                      <button className="btn !py-1 !text-xs" onClick={() => adulterar(m.codigo)}>Simular adulteração</button>
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          </div>
        </div>
      </div>

      {doc && (
        <section className="dossie card p-8 mt-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-xs text-muted">VICTORIA360 · Manifesto digital de transporte</div>
              <h2 className="text-2xl font-bold mt-1">{doc.codigo}</h2>
              <div className="text-[13px] text-muted mt-1">{doc.corpo.operacao} · emitido em {fmtData(doc.corpo.emitidoEm)}</div>
            </div>
            <button className="btn no-print" onClick={() => window.print()}><Printer className="size-4" /> Imprimir</button>
          </div>
          <div className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2 text-[13.5px]">
            {[
              ['Transportadora', `${doc.corpo.transportadora} (NIF ${doc.corpo.nif})`],
              ['Viatura', `${doc.corpo.matricula} · chassis ${doc.corpo.chassis}`],
              ['Equipamento IoT', doc.corpo.dispositivo || '—'],
              ['Motorista', `${doc.corpo.motorista} · carta ${doc.corpo.carta}`],
              ['Carga declarada', `${doc.corpo.combustivel} · ${litros(doc.corpo.litros)}`],
              ['Percurso', `${doc.corpo.origem} → ${doc.corpo.destino}`],
              ['Postos obrigatórios', doc.corpo.postos.join(', ')],
            ].map(([l, v]) => (
              <div key={l}>
                <div className="text-xs text-muted">{l}</div>
                <div className="mt-0.5 font-medium">{v}</div>
              </div>
            ))}
          </div>
          <div className="mt-6 pt-4 border-t border-line text-[11.5px] text-muted">
            <div>Selo SHA-256</div>
            <div className="font-mono break-all text-ink mt-1">{doc.hash}</div>
            <p className="mt-2">A autenticidade confirma-se no sistema pelo código do manifesto. Este documento não substitui a decisão da autoridade competente.</p>
          </div>
          <div className="mt-3"><Tag tom="info">Documento selado</Tag></div>
        </section>
      )}
    </>
  )
}