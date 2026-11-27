import { useState } from 'react'
import { Fuel, ArrowRight } from 'lucide-react'
import clsx from 'clsx'
import { PERFIS, useAuth, type Perfil } from '@/lib/auth'
import LoginScene from '@/components/LoginScene'

const ORDEM: Perfil[] = ['admin', 'regulador', 'operador', 'transportadora', 'fiscal']

export default function Login() {
  const { entrar } = useAuth()
  const [senha, setSenha] = useState('Victoria360#Demo')
  const [erro, setErro] = useState('')
  const [a, setA] = useState(false)
  const [perfil, setPerfil] = useState<Perfil>('admin')
  const email = `${perfil}@victoria360.ao`

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.05fr_1fr]">
      <div className="hidden lg:flex flex-col justify-between login-hero theme-dark p-12">
        <LoginScene />
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-lg bg-brand text-[#140803] grid place-items-center">
            <Fuel className="size-5" strokeWidth={2.2} />
          </div>
          <div className="font-bold text-lg tracking-tight">VICTORIA<span className="text-brand">360</span></div>
        </div>

        <div>
          <h1 className="text-[40px] leading-[1.1] font-bold max-w-lg">
            Cada transporte identificado.<br />
            Cada percurso acompanhado.<br />
            <span className="text-brand">Cada fiscalização registada.</span>
          </h1>
          <p className="mt-6 text-[15px] text-muted max-w-md">
            Sistema inteligente de rastreamento e fiscalização do transporte de combustíveis, com decisões auditáveis do carregamento à entrega.
          </p>
        </div>

        <div className="text-xs text-muted">Webtec Solution · Mavkele Soluções · Angola · 2026</div>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-12 login-form-side">
        <form
          className="w-full max-w-md card p-7 sm:p-9"
          onSubmit={(e) => {
            e.preventDefault()
            setErro('')
            setA(true)
            entrar(email, senha).then((m) => {
              setA(false)
              if (m) setErro(m)
            })
          }}
        >
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="size-9 rounded-lg bg-brand text-[#140803] grid place-items-center"><Fuel className="size-[18px]" strokeWidth={2.2} /></div>
            <div className="font-bold text-lg">VICTORIA<span className="text-brand">360</span></div>
          </div>

          <h2 className="text-2xl font-bold">Entrar</h2>
          <p className="mt-1.5 text-sm text-muted">Acesso à plataforma de fiscalização.</p>

          <label className="block mt-8">
            <span className="text-xs font-medium text-muted">Correio electrónico</span>
            <input
              value={email}
              readOnly
              className="mt-1.5 block w-full rounded-lg border border-line bg-elevated px-3.5 py-3 text-[14px] outline-none focus:border-brand"
            />
          </label>
          <label className="block mt-4">
            <span className="text-xs font-medium text-muted">Palavra-passe</span>
            <input
              type="password"
              value={senha} onChange={(e) => setSenha(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-line bg-elevated px-3.5 py-3 text-[14px] outline-none focus:border-brand"
            />
          </label>

          <div className="mt-6">
            <div className="text-xs font-medium text-muted mb-2">Perfil de demonstração</div>
            <div className="space-y-2">
              {ORDEM.map((p) => (
                <button
                  type="button"
                  key={p}
                  onClick={() => setPerfil(p)}
                  className={clsx(
                    'w-full flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors',
                    perfil === p ? 'border-brand bg-brand/10' : 'border-line hover:bg-ink/[0.03]',
                  )}
                >
                  <div>
                    <div className="text-[13.5px] font-semibold">{PERFIS[p].label}</div>
                    <div className="text-xs text-muted">{PERFIS[p].entidade}</div>
                  </div>
                  <span className={clsx('size-4 rounded-full border-2', perfil === p ? 'border-brand bg-brand' : 'border-line')} />
                </button>
              ))}
            </div>
          </div>

          {erro && <div className="mt-5 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">{erro}</div>}
          <button type="submit" disabled={a} className="btn btn-primary w-full mt-7 !py-3 !text-[14px]">
            Entrar <ArrowRight className="size-4" />
          </button>
          <p className="mt-4 text-xs text-muted text-center">Ambiente de demonstração. Não é necessária palavra-passe real.</p>
        </form>
      </div>
    </div>
  )
}