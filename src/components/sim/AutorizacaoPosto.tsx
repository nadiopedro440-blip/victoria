import type { Snap } from '@/lib/simulacao/motor'

export default function AutorizacaoPosto({ snap, onAutorizar }: { snap: Snap | null; onAutorizar: () => void }) {
  if (!snap?.aguarda) return null
  const violados = snap.selos.filter((x) => x === 'violado').length
  return (
    <div className="absolute bottom-20 left-1/2 z-[1150] w-[min(440px,92%)] -translate-x-1/2 rounded-xl border border-white/20 bg-black/85 p-4 text-white">
      <div className="text-[14px] font-semibold">Posto P{snap.postoIdx + 1}: a viatura aguarda a sua autorização</div>
      <div className={'mt-1 text-[12.5px] ' + (violados ? 'text-red-300' : 'text-green-300')}>
        {violados ? `${violados} selo(s) violado(s)` : 'Selos intactos'} · {snap.alertas.length} alerta(s) na viagem
      </div>
      {snap.alertas.slice(-2).map((a) => <div key={a.id} className="mt-1 text-[12px] text-white/70">• {a.titulo}</div>)}
      <button type="button" className="btn btn-primary mt-3 w-full" onClick={onAutorizar}>Autorizar passagem</button>
    </div>
  )
}