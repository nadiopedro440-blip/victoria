import { COR_NIVEL, type Nivel } from '@/lib/risco'

export default function Medidor({ score, nivel }: { score: number; nivel: Nivel }) {
  const c = Math.PI * 70
  return (
    <svg viewBox="0 0 180 104" className="w-full max-w-[280px] mx-auto" role="img" aria-label={`Pontuação de risco ${score} em 100`}>
      <path d="M20 90 A70 70 0 0 1 160 90" fill="none" stroke="var(--color-line)" strokeWidth="14" strokeLinecap="round" />
      <path
        d="M20 90 A70 70 0 0 1 160 90"
        fill="none"
        stroke={COR_NIVEL[nivel]}
        strokeWidth="14"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - score / 100)}
        style={{ transition: 'stroke-dashoffset 0.6s ease, stroke 0.3s ease' }}
      />
      <text x="90" y="80" textAnchor="middle" fontSize="34" fontWeight="800" fill="var(--color-ink)" style={{ fontFamily: 'var(--font-display)' }}>{score}</text>
      <text x="90" y="98" textAnchor="middle" fontSize="10" fill="var(--color-muted)">de 100</text>
    </svg>
  )
}