export type LatLng = [number, number]

const LUANDA: LatLng = [-8.82, 13.27]
const CATETE: LatLng = [-9.1, 13.7]
const SUMBE: LatLng = [-11.2, 13.84]
const CATUMBELA: LatLng = [-12.43, 13.55]
const BENGUELA: LatLng = [-12.58, 13.41]
const CAALA: LatLng = [-12.85, 15.56]
const HUAMBO: LatLng = [-12.78, 15.74]
const LOBITO: LatLng = [-12.35, 13.54]

export const rotas: Record<string, LatLng[]> = {
  'OP-2026-0412': [LUANDA, CATETE, [-10.2, 13.8], SUMBE, CATUMBELA, BENGUELA],
  'OP-2026-0413': [LUANDA, CATETE, [-9.69, 14.43], [-9.65, 15.4], [-9.54, 16.34]],
  'OP-2026-0414': [LOBITO, CATUMBELA, [-12.5, 14.3], CAALA, HUAMBO],
  'OP-2026-0415': [LOBITO, [-13.4, 13.4], [-14.1, 13.5], [-14.92, 13.49]],
  'OP-2026-0416': [LUANDA, CATETE, [-10.2, 13.8], SUMBE],
  'OP-2026-0417': [LOBITO, CATUMBELA, BENGUELA],
  'OP-2026-0418': [LUANDA, CATETE, SUMBE, CATUMBELA, [-12.5, 14.3], CAALA, HUAMBO],
}

/** Pontos do percurso percorrido até pct (0-100). */
export function trecho(route: LatLng[], pct: number): LatLng[] {
  const t = Math.min(Math.max(pct, 0), 100) / 100
  const seg = route.slice(1).map((p, i) => Math.hypot(p[0] - route[i][0], p[1] - route[i][1]))
  const total = seg.reduce((a, b) => a + b, 0)
  let alvo = t * total
  const out: LatLng[] = [route[0]]
  for (let i = 0; i < seg.length; i++) {
    if (alvo >= seg[i]) {
      out.push(route[i + 1])
      alvo -= seg[i]
    } else {
      const k = seg[i] === 0 ? 0 : alvo / seg[i]
      out.push([
        route[i][0] + (route[i + 1][0] - route[i][0]) * k,
        route[i][1] + (route[i + 1][1] - route[i][1]) * k,
      ])
      break
    }
  }
  return out
}

export function pointAt(route: LatLng[], pct: number): LatLng {
  const t = trecho(route, pct)
  return t[t.length - 1]
}