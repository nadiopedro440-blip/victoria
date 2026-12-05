import { useEffect, useRef, useState, type ReactNode } from 'react'

export const n0 = (v: number) => Math.round(v).toLocaleString('pt-PT')
export const compacto = (v: number) =>
  v >= 1e6 ? `${(v / 1e6).toLocaleString('pt-PT', { maximumFractionDigits: 2 })} M`
  : v >= 1e4 ? `${(v / 1e3).toLocaleString('pt-PT', { maximumFractionDigits: 0 })} mil`
  : n0(v)

export function Cartao({ titulo, sub, direita, children, className = '' }: { titulo: string; sub?: string; direita?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card rg-cartao ${className}`}>
      <header>
        <div><h3>{titulo}</h3>{sub && <p>{sub}</p>}</div>
        {direita}
      </header>
      <div className="rg-corpo">{children}</div>
    </section>
  )
}

export const Vazio = ({ texto = 'Sem dados neste período.' }: { texto?: string }) => <div className="rg-vazio">{texto}</div>

export const Legenda = ({ itens }: { itens: { nome: string; cor: string }[] }) => (
  <ul className="rg-legenda">{itens.map((i) => <li key={i.nome}><i style={{ background: i.cor }} />{i.nome}</li>)}</ul>
)

export function Faisca({ valores, cor }: { valores: number[]; cor: string }) {
  if (valores.length < 2 || valores.every((v) => v === 0)) return null
  const max = Math.max(...valores, 1)
  const pts = valores.map((v, i) => `${(i / (valores.length - 1)) * 100},${28 - (v / max) * 25}`).join(' ')
  return (
    <svg className="rg-faisca" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
      <polygon points={`0,30 ${pts} 100,30`} fill={cor} opacity="0.1" />
      <polyline points={pts} fill="none" stroke={cor} strokeWidth="1.8" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  )
}

export interface Serie { nome: string; cor: string; valores: number[] }

export function Linhas({ rotulos, series, altura = 260 }: { rotulos: string[]; series: Serie[]; altura?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(600)
  const [sel, setSel] = useState<number | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const o = new ResizeObserver(([e]) => setW(Math.max(240, e.contentRect.width)))
    o.observe(el)
    return () => o.disconnect()
  }, [])
  const e = 36, d = 10, c = 10, b = 24
  const bruto = Math.max(...series.flatMap((s) => s.valores), 1)
  const passoBase = Math.pow(10, Math.floor(Math.log10(bruto / 4 || 1)))
  const passo = Math.max(1, [1, 2, 5, 10].map((m) => m * passoBase).find((p) => p * 4 >= bruto) ?? bruto)
  const max = passo * 4
  const n = rotulos.length
  const x = (i: number) => e + (n <= 1 ? 0 : (i / (n - 1)) * (w - e - d))
  const y = (v: number) => c + (1 - v / max) * (altura - c - b)
  const cada = Math.max(1, Math.ceil(n / Math.floor(w / 70)))
  // curva suave sem ultrapassar os valores reais
  const curva = (vs: number[]) => vs.map((v, i) => {
    if (i === 0) return `M${x(0)},${y(v)}`
    const m = (x(i - 1) + x(i)) / 2
    return `C${m},${y(vs[i - 1])} ${m},${y(v)} ${x(i)},${y(v)}`
  }).join(' ')
  return (
    <div ref={ref} className="rg-graf">
      <svg width={w} height={altura} role="img" aria-label={series.map((s) => s.nome).join(', ')}
        onMouseLeave={() => setSel(null)}
        onMouseMove={(ev) => {
          const px = ev.clientX - ev.currentTarget.getBoundingClientRect().left
          const zoom = ev.currentTarget.getBoundingClientRect().width / w || 1
          setSel(Math.max(0, Math.min(n - 1, Math.round(((px / zoom - e) / (w - e - d)) * (n - 1)))))
        }}>
        {[0, 1, 2, 3, 4].map((k) => (
          <g key={k}>
            <line x1={e} x2={w - d} y1={y(k * passo)} y2={y(k * passo)} stroke="var(--color-line)" />
            <text x={e - 8} y={y(k * passo) + 4} textAnchor="end" className="rg-eixo">{compacto(k * passo)}</text>
          </g>
        ))}
        {rotulos.map((r, i) => (i % cada === 0 ? <text key={i} x={x(i)} y={altura - 6} textAnchor={i === 0 ? 'start' : 'middle'} className="rg-eixo">{r}</text> : null))}
        {series.map((s, k) => (
          <g key={s.nome}>
            {k === 0 && <path d={`${curva(s.valores)} L${x(n - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={s.cor} opacity="0.1" />}
            <path d={curva(s.valores)} fill="none" stroke={s.cor} strokeWidth="2" />
          </g>
        ))}
        {sel !== null && (
          <g>
            <line x1={x(sel)} x2={x(sel)} y1={c} y2={y(0)} stroke="var(--color-muted)" strokeDasharray="3 3" />
            {series.map((s) => <circle key={s.nome} cx={x(sel)} cy={y(s.valores[sel])} r="4.5" fill={s.cor} stroke="var(--color-surface)" strokeWidth="2" />)}
          </g>
        )}
      </svg>
      {sel !== null && (
        <div className="rg-dica" style={x(sel) > w / 2 ? { right: w - x(sel) + 12 } : { left: x(sel) + 12 }}>
          <b>{rotulos[sel]}</b>
          {series.map((s) => <span key={s.nome}><i style={{ background: s.cor }} />{s.nome}<em>{n0(s.valores[sel])}</em></span>)}
        </div>
      )}
    </div>
  )
}

export function Barras({ itens, cor, formato = n0 }: { itens: { nome: string; valor: number; nota?: string; cor?: string }[]; cor: string; formato?: (v: number) => string }) {
  const max = Math.max(...itens.map((i) => i.valor), 1)
  return (
    <ul className="rg-barras">
      {itens.map((i) => (
        <li key={i.nome} title={`${i.nome}: ${n0(i.valor)}${i.nota ? ' · ' + i.nota : ''}`}>
          <div><span>{i.nome}</span><em>{formato(i.valor)}{i.nota && <small>{i.nota}</small>}</em></div>
          <div className="rg-trilho"><div style={{ width: `${(i.valor / max) * 100}%`, background: i.cor ?? cor }} /></div>
        </li>
      ))}
    </ul>
  )
}

export function Anel({ partes, centro, legendaCentro }: { partes: { nome: string; valor: number; cor: string; nota?: string }[]; centro: string; legendaCentro: string }) {
  const [sel, setSel] = useState<number | null>(null)
  const total = partes.reduce((s, p) => s + p.valor, 0) || 1
  const R = 62, C = 2 * Math.PI * R
  let acumulado = 0
  return (
    <div className="rg-anel">
      <svg viewBox="0 0 160 160" width="176" height="176">
        <circle cx="80" cy="80" r={R} fill="none" stroke="var(--color-line)" strokeWidth="18" opacity="0.5" />
        {partes.map((p, i) => {
          const len = (p.valor / total) * C
          const el = (
            <circle key={p.nome} cx="80" cy="80" r={R} fill="none" stroke={p.cor} strokeWidth={sel === i ? 23 : 18}
              strokeDasharray={`${Math.max(len - (partes.length > 1 ? 2 : 0), 0)} ${C}`} strokeDashoffset={-acumulado}
              transform="rotate(-90 80 80)" onMouseEnter={() => setSel(i)} onMouseLeave={() => setSel(null)} />
          )
          acumulado += len
          return el
        })}
        <text x="80" y="79" textAnchor="middle" className="rg-anel-valor">{sel === null ? centro : `${Math.round((partes[sel].valor / total) * 100)} %`}</text>
        <text x="80" y="97" textAnchor="middle" className="rg-eixo">{sel === null ? legendaCentro : partes[sel].nome}</text>
      </svg>
      <ul>
        {partes.map((p, i) => (
          <li key={p.nome} onMouseEnter={() => setSel(i)} onMouseLeave={() => setSel(null)}>
            <i style={{ background: p.cor }} />
            <div><span>{p.nome}</span><small>{p.nota}</small></div>
            <em>{Math.round((p.valor / total) * 100)} %</em>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Empilhadas({ linhas, chaves }: { linhas: { nome: string; total: number; valores: number[] }[]; chaves: { nome: string; cor: string }[] }) {
  const max = Math.max(...linhas.map((l) => l.total), 1)
  return (
    <>
      <Legenda itens={chaves} />
      <ul className="rg-barras">
        {linhas.map((l) => (
          <li key={l.nome}>
            <div><span>{l.nome}</span><em>{n0(l.total)}</em></div>
            <div className="rg-pilha" style={{ width: `${(l.total / max) * 100}%` }}>
              {l.valores.map((v, i) => (v > 0 ? <div key={chaves[i].nome} style={{ flexGrow: v, background: chaves[i].cor }} title={`${l.nome} · ${chaves[i].nome}: ${v}`} /> : null))}
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
const BLOCOS = ['00–04', '04–08', '08–12', '12–16', '16–20', '20–24']

export function Calor({ celulas }: { celulas: { dia: number; bloco: number; valor: number }[] }) {
  const max = Math.max(...celulas.map((c) => c.valor), 1)
  const valor = (d: number, b: number) => celulas.find((c) => c.dia === d && c.bloco === b)?.valor ?? 0
  return (
    <div className="rg-calor">
      <span />
      {BLOCOS.map((b) => <b key={b}>{b}</b>)}
      {DIAS.map((nome, i) => (
        <div key={nome} style={{ display: 'contents' }}>
          <b>{nome}</b>
          {BLOCOS.map((bl, j) => {
            const v = valor(i + 1, j)
            const f = v / max
            return (
              <div key={bl} title={`${nome}, ${bl} h: ${v} alerta(s)`}
                style={{ background: v ? `color-mix(in srgb, #257de0 ${Math.round(14 + f * 86)}%, var(--color-surface))` : 'var(--color-elevated)', color: f > 0.5 ? '#fff' : 'var(--color-ink)' }}>
                {v || ''}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}