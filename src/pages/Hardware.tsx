import CodigosHardware from '@/components/CodigosHardware'
import { useState } from 'react'
import PageHeader from '@/components/ui/PageHeader'
import HardwareViatura from '@/components/HardwareViatura'
import { viaturas } from '@/data/cadastros'
import { useDados } from '@/lib/dados'

const campo = 'mt-1 block w-full max-w-sm rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]'

export default function Hardware() {
  useDados()
  const [mat, setMat] = useState('')
  const sel = mat || viaturas[0]?.matricula || ''
  return (
    <>
      <PageHeader title="Hardware" subtitle="Posição, ligação à rede, sensores e eventos reportados pelas unidades instaladas." />
      <label className="mb-4 block">
        <span className="text-xs text-muted">Viatura</span>
        <select className={campo} value={sel} onChange={(e) => setMat(e.target.value)}>
          {viaturas.map((v) => <option key={v.matricula} value={v.matricula}>{v.matricula}{v.dispositivo ? ` · ${v.dispositivo}` : ''}</option>)}
        </select>
      </label>
      {sel ? <HardwareViatura matricula={sel} /> : <div className="card p-5 text-sm text-muted">Ainda não há viaturas.</div>}
    <CodigosHardware so="transportadora" />
    </>
  )
}