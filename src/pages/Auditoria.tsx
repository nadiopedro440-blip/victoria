import { useEffect, useState } from 'react'
import { Hammer, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import Tag from '@/components/ui/Tag'

function hashSimples(t: string): string {
  let out = ''
  for (let s = 0; s < 8; s++) {
    let h = 2166136261 ^ (s * 16777619)
    for (let i = 0; i < t.length; i++) {
      h ^= t.charCodeAt(i)
      h = Math.imul(h, 16777619)
    }
    out += (h >>> 0).toString(16).padStart(8, '0')
  }
  return out
}

async function sha256(texto: string): Promise<string> {
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('')
  }
  return hashSimples(texto)
}

interface Corpo { hora: string; ator: string; acao: string; detalhe: string }
interface Registo extends Corpo { id: number; prev: string; hash: string }

const GENESIS = '0'.repeat(64)

const BASE: Corpo[] = [
  { hora: '04 Nov · 06:10', ator: 'Kwanza Cargas', acao: 'Operação criada', detalhe: 'OP-2026-0412 · LD-41-27-AC' },
  { hora: '04 Nov · 06:48', ator: 'Terminal de Luanda', acao: 'Carregamento validado', detalhe: 'OP-2026-0412 · 30 000 L Gasóleo' },
  { hora: '04 Nov · 07:05', ator: 'DV-1001', acao: 'Saída da origem', detalhe: 'Monitorização iniciada' },
  { hora: '04 Nov · 07:52', ator: 'Sara Mendes (IRDP)', acao: 'Continuação autorizada', detalhe: 'RF-100231 · PC-001 · LD-41-27-AC' },
  { hora: '04 Nov · 07:31', ator: 'Teresa Bento (IRDP)', acao: 'Aprovada com observação', detalhe: 'RF-100232 · PC-001 · LD-18-90-FD' },
  { hora: '04 Nov · 06:58', ator: 'Rui Cardoso (ANTT)', acao: 'Viatura retida', detalhe: 'RF-100234 · PC-004 · HU-22-14-MN' },
  { hora: '04 Nov · 08:14', ator: 'Helena Baptista (ANTT)', acao: 'Continuação autorizada', detalhe: 'RF-100233 · PC-003 · BA-07-33-KL' },
  { hora: '04 Nov · 08:31', ator: 'Administrador', acao: 'Alerta encaminhado', detalhe: 'AL-0929 · autoridade competente' },
]

async function construir(): Promise<Registo[]> {
  const out: Registo[] = []
  let prev = GENESIS
  for (let i = 0; i < BASE.length; i++) {
    const hash = await sha256(prev + JSON.stringify(BASE[i]))
    out.push({ id: i + 1, ...BASE[i], prev, hash })
    prev = hash
  }
  return out
}

async function verificar(regs: Registo[]): Promise<number | null> {
  let prev = GENESIS
  for (const r of regs) {
    const corpo: Corpo = { hora: r.hora, ator: r.ator, acao: r.acao, detalhe: r.detalhe }
    if (r.prev !== prev) return r.id
    if ((await sha256(r.prev + JSON.stringify(corpo))) !== r.hash) return r.id
    prev = r.hash
  }
  return null
}

export default function Auditoria() {
  const [regs, setRegs] = useState<Registo[]>([])
  const [falha, setFalha] = useState<number | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    construir().then(setRegs)
  }, [])

  const correr = async () => {
    setBusy(true)
    setFalha(await verificar(regs))
    setBusy(false)
  }

  const adulterar = () => {
    setRegs((rs) => rs.map((r) => (r.id === 4 ? { ...r, detalhe: r.detalhe + ' (alterado)' } : r)))
    setFalha(undefined)
  }

  const repor = async () => {
    setRegs(await construir())
    setFalha(undefined)
  }

  const estado = (id: number) => {
    if (falha === undefined) return <Tag>Por verificar</Tag>
    if (falha === null || id < falha) return <Tag tom="ok">Íntegro</Tag>
    if (id === falha) return <Tag tom="danger">Adulterado</Tag>
    return <Tag tom="warn">Posterior à adulteração</Tag>
  }

  return (
    <>
      <PageHeader
        title="Auditoria"
        subtitle="Cada registo guarda o hash SHA-256 do anterior. Qualquer alteração ou remoção quebra a cadeia e fica detectável."
        actions={
          <>
            <button className="btn" onClick={repor}><RefreshCw className="size-4" /> Repor</button>
            <button className="btn" onClick={adulterar}><Hammer className="size-4" /> Simular adulteração</button>
            <button className="btn btn-primary" onClick={correr} disabled={busy || regs.length === 0}>
              <ShieldCheck className="size-4" /> Verificar integridade
            </button>
          </>
        }
      />

      {falha === null && (
        <div className="card border-ok/50 p-4 mb-4 flex items-center gap-3 text-[13.5px]">
          <ShieldCheck className="size-5 text-ok shrink-0" />
          <span><span className="font-semibold text-ok">Cadeia íntegra.</span> {regs.length} registos verificados, sem qualquer alteração.</span>
        </div>
      )}
      {typeof falha === 'number' && (
        <div className="card border-danger/50 p-4 mb-4 flex items-center gap-3 text-[13.5px]">
          <ShieldAlert className="size-5 text-danger shrink-0" />
          <span>
            <span className="font-semibold text-danger">Adulteração detectada no registo #{falha}.</span> O conteúdo já não corresponde ao hash guardado, e os registos seguintes
            deixam de ser confiáveis.
          </span>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="text-xs text-muted border-b border-line">
                <th className="font-medium px-4 py-3">#</th>
                <th className="font-medium px-4 py-3">Data e hora</th>
                <th className="font-medium px-4 py-3">Responsável</th>
                <th className="font-medium px-4 py-3">Acção</th>
                <th className="font-medium px-4 py-3">Detalhe</th>
                <th className="font-medium px-4 py-3">Hash anterior</th>
                <th className="font-medium px-4 py-3">Hash</th>
                <th className="font-medium px-4 py-3">Estado</th>
              </tr>
            </thead>
            <tbody>
              {regs.map((r) => (
                <tr key={r.id} className="border-b border-line/70 last:border-0">
                  <td className="px-4 py-3 font-mono text-muted">{r.id}</td>
                  <td className="px-4 py-3 text-muted whitespace-nowrap">{r.hora}</td>
                  <td className="px-4 py-3 font-medium">{r.ator}</td>
                  <td className="px-4 py-3">{r.acao}</td>
                  <td className="px-4 py-3 text-muted">{r.detalhe}</td>
                  <td className="px-4 py-3 font-mono text-[11.5px] text-muted">{r.prev.slice(0, 8)}…</td>
                  <td className="px-4 py-3 font-mono text-[11.5px]">{r.hash.slice(0, 8)}…</td>
                  <td className="px-4 py-3">{estado(r.id)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted">
        Demonstração no browser. No sistema real, a cadeia fica no servidor, onde nem os administradores a conseguem reescrever em silêncio.
      </p>
    </>
  )
}