import { useMemo } from 'react'

const LINHA = 'rgba(255,150,70,0.6)'
const LINHA_FRACA = 'rgba(255,150,70,0.3)'
const PREENCHER = 'rgba(255,140,60,0.10)'

function PumpJack({ x, y, s = 1, atraso = 0, animar }: { x: number; y: number; s?: number; atraso?: number; animar: boolean }) {
  const dur = '4.2s'
  const begin = `${-atraso}s`
  const spline = '.45 0 .55 1;.45 0 .55 1'
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={LINHA} strokeWidth={2.5} fill={PREENCHER} strokeLinejoin="round" strokeLinecap="round">
      <path d="M-18 0 L0 -75 L18 0" fill="none" />
      <path d="M-9 -38 H9" fill="none" />
      <rect x="-30" y="-5" width="60" height="5" rx="2" />
      <rect x="-68" y="-10" width="12" height="10" rx="2" />
      <circle cx="52" cy="-14" r="12" />
      <line x1="52" y1="-14" x2="52" y2="-24" fill="none">
        {animar && <animateTransform attributeName="transform" type="rotate" values="0 52 -14;360 52 -14" dur={dur} begin={begin} repeatCount="indefinite" />}
      </line>
      <g transform="translate(0 -75)">
        <g>
          {animar && (
            <animateTransform attributeName="transform" type="rotate" values="-7 0 0;7 0 0;-7 0 0" keyTimes="0;0.5;1" calcMode="spline" keySplines={spline} dur={dur} begin={begin} repeatCount="indefinite" />
          )}
          <path d="M-60 -6 H52 V4 H-60 Z" />
          <path d="M-60 -12 Q-76 -2 -64 16 L-54 11 Q-62 0 -54 -6 Z" />
          <rect x="34" y="4" width="18" height="22" rx="3" />
        </g>
        <g>
          {animar && (
            <animateTransform attributeName="transform" type="translate" values="0 6.5;0 -6.5;0 6.5" keyTimes="0;0.5;1" calcMode="spline" keySplines={spline} dur={dur} begin={begin} repeatCount="indefinite" />
          )}
          <line x1="-62" y1="14" x2="-62" y2="72" fill="none" />
        </g>
      </g>
    </g>
  )
}

function Torre({ x, y, h }: { x: number; y: number; h: number }) {
  const n = 8
  const meia = (i: number) => 4 + (30 - 4) * (i / n)
  const py = (i: number) => y - h + (h * i) / n
  let d = `M${x - 4} ${y - h} L${x - 30} ${y} M${x + 4} ${y - h} L${x + 30} ${y}`
  for (let i = 0; i <= n; i++) d += ` M${x - meia(i)} ${py(i)} H${x + meia(i)}`
  for (let i = 0; i < n; i++) {
    d += ` M${x - meia(i)} ${py(i)} L${x + meia(i + 1)} ${py(i + 1)} M${x + meia(i)} ${py(i)} L${x - meia(i + 1)} ${py(i + 1)}`
  }
  return (
    <g>
      <path d={d} fill="none" stroke={LINHA_FRACA} strokeWidth={1.6} />
      <rect x={x - 8} y={y - h - 8} width={16} height={8} rx={2} fill={PREENCHER} stroke={LINHA} strokeWidth={2} />
      <circle className="fx v-blink" cx={x} cy={y - h - 14} r={3} fill="#ff4d4d" />
    </g>
  )
}

const FUMO = [
  { x: 537, y: 572 },
  { x: 584, y: 644 },
  { x: 632, y: 704 },
]

const GOTAS = Array.from({ length: 16 }, (_, i) => ({
  x: 350 + ((i * 89) % 430),
  y: 870 - (i % 4) * 14,
  k: 0.7 + (i % 3) * 0.35,
  dur: 8 + (i % 5) * 1.7,
  atraso: -((i * 1.9) % 12),
  gota: i % 2 === 0,
}))

const SUPORTES = [30, 150, 270, 390, 510, 630, 750]

export default function LoginScene() {
  const animar = useMemo(
    () => typeof window === 'undefined' || !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  )

  return (
    <div className="login-scene" aria-hidden="true">
      <svg viewBox="0 0 800 1000" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="v-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ff6a1f" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#ff6a1f" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="v-horizon" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ff6a1f" stopOpacity="0" />
            <stop offset="100%" stopColor="#ff6a1f" stopOpacity="0.2" />
          </linearGradient>
          <linearGradient id="v-fade" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#120e0a" stopOpacity="0.55" />
            <stop offset="60%" stopColor="#120e0a" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* brilho e horizonte */}
        <circle className="fx v-pulse" cx="640" cy="690" r="340" fill="url(#v-glow)" />
        <rect x="0" y="700" width="800" height="180" fill="url(#v-horizon)" />

        {/* anéis de rastreamento */}
        <g fill="none">
          <circle cx="600" cy="430" r="120" stroke="rgba(255,255,255,0.06)" />
          <circle cx="600" cy="430" r="190" stroke="rgba(255,255,255,0.05)" />
          <circle className="fx v-spin" cx="600" cy="430" r="155" stroke="rgba(255,140,60,0.38)" strokeWidth={2} strokeDasharray="2 12" strokeLinecap="round" />
        </g>

        {/* torre de perfuração */}
        <Torre x={315} y={880} h={300} />

        {/* refinaria */}
        <g stroke={LINHA} strokeWidth={2} fill={PREENCHER} strokeLinejoin="round">
          <path d="M520 880 V600 Q520 580 537 580 Q554 580 554 600 V880 Z" />
          <path d="M570 880 V670 Q570 652 584 652 Q598 652 598 670 V880 Z" />
          <path d="M612 880 V730 Q612 712 632 712 Q652 712 652 730 V880 Z" />
          <path
            d="M520 640 H554 M520 700 H554 M520 760 H554 M520 820 H554 M570 710 H598 M570 770 H598 M570 830 H598 M612 770 H652 M612 825 H652"
            fill="none" stroke={LINHA_FRACA} strokeWidth={1.6}
          />
          <path d="M360 880 V832 Q400 812 440 832 V880 Z" />
          <path d="M452 880 V846 Q482 832 512 846 V880 Z" />
          <path d="M698 880 L700 566 H706 L708 880 Z" />
          <path d="M652 790 H703 M440 862 H520 M554 862 H570 M598 862 H612 M652 862 H698 M708 862 H780" fill="none" stroke={LINHA_FRACA} strokeWidth={2} />
          <rect x="730" y="838" width="52" height="42" rx="3" />
        </g>
        <g fill="#ffb066" stroke="none">
          {[0, 1, 2].map((i) => (
            <rect key={i} className="v-win" x={738 + i * 15} y={850} width={8} height={8} rx={1} style={{ animationDelay: `${-i * 1.7}s` }} />
          ))}
        </g>

        {/* chama do flare */}
        <circle className="fx v-pulse" cx="703" cy="540" r="70" fill="url(#v-glow)" />
        <g transform="translate(703 562)">
          <path className="fx v-flame" d="M0 0 C-11 -12 -9 -26 0 -44 C9 -26 11 -12 0 0 Z" fill="#ff6a1f" />
          <path className="fx v-flame" d="M0 0 C-5 -6 -4 -14 0 -24 C4 -14 5 -6 0 0 Z" fill="#ffd08a" style={{ animationDelay: '-0.4s' }} />
        </g>

        {/* fumo das colunas */}
        <g fill="rgba(255,190,140,0.5)">
          {FUMO.flatMap((f, i) =>
            [0, 1, 2].map((k) => (
              <circle key={`${i}-${k}`} className="fx v-fumo" cx={f.x} cy={f.y} r={9} style={{ animationDelay: `${-(i * 1.3 + k * 2.4)}s` }} />
            )),
          )}
        </g>

        {/* gotas de petróleo e brasas */}
        {GOTAS.map((g, i) => (
          <g key={i} transform={`translate(${g.x} ${g.y}) scale(${g.k})`}>
            {g.gota ? (
              <path
                className="v-rise"
                d="M0 -7 C4 -1 6 2 6 4.5 A6 6 0 0 1 -6 4.5 C-6 2 -4 -1 0 -7 Z"
                fill="#ff8a3d"
                style={{ animationDuration: `${g.dur}s`, animationDelay: `${g.atraso}s` }}
              />
            ) : (
              <circle className="v-rise" r={2} fill="#ffb066" style={{ animationDuration: `${g.dur}s`, animationDelay: `${g.atraso}s` }} />
            )}
          </g>
        ))}

        {/* chão, oleoduto e estrada */}
        <rect x="0" y="880" width="800" height="120" fill="rgba(0,0,0,0.38)" />
        <line x1="0" y1="880" x2="800" y2="880" stroke={LINHA_FRACA} strokeWidth={2} />
        {SUPORTES.map((sx) => (
          <rect key={sx} x={sx} y={898} width={6} height={14} fill={LINHA_FRACA} />
        ))}
        <line x1="0" y1="898" x2="800" y2="898" stroke="rgba(255,140,60,0.35)" strokeWidth={7} strokeLinecap="round" />
        <line className="v-flow" x1="0" y1="898" x2="800" y2="898" stroke="#ffb066" strokeWidth={2} strokeDasharray="10 14" opacity={0.85} />
        <rect x="0" y="930" width="800" height="70" fill="rgba(0,0,0,0.25)" />
        <line className="v-road" x1="0" y1="968" x2="800" y2="968" stroke="rgba(255,255,255,0.28)" strokeWidth={2} strokeDasharray="22 22" />

        {/* cavalos-de-pau */}
        <PumpJack x={85} y={880} s={0.95} atraso={0} animar={animar} />
        <PumpJack x={215} y={880} s={0.7} atraso={1.6} animar={animar} />

        {/* camião-cisterna */}
        <g transform="translate(0 955)">
          <g className="v-truck">
            <g stroke={LINHA} strokeWidth={2} fill={PREENCHER} strokeLinejoin="round">
              <rect x="0" y="-36" width="98" height="30" rx="15" />
              <path d="M26 -36 V-6 M50 -36 V-6 M74 -36 V-6" fill="none" stroke={LINHA_FRACA} />
              <rect x="-2" y="-8" width="134" height="4" rx="2" />
              <path d="M104 -6 V-30 H120 L134 -16 V-6 Z" />
              <path d="M110 -26 H119 L127 -17 H110 Z" fill="rgba(255,200,140,0.35)" stroke="none" />
              {[18, 38, 112].map((wx) => (
                <circle key={wx} cx={wx} cy={-5} r={7} fill="#17110c" />
              ))}
            </g>
            <text x="49" y="-16" textAnchor="middle" fontSize="10" fontWeight="700" fill="rgba(255,176,102,0.95)" style={{ letterSpacing: '0.08em' }}>
              VICTORIA360
            </text>
            <circle cx="122" cy="-38" r="3.5" fill="#ff6a1f" />
            <circle className="fx v-ping" cx="122" cy="-38" r="6" fill="none" stroke="#ff6a1f" strokeWidth={1.5} />
          </g>
        </g>

        {/* protecção do texto */}
        <rect x="0" y="0" width="800" height="1000" fill="url(#v-fade)" />
      </svg>
    </div>
  )
}