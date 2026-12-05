import { useState } from 'react'
import { Fuel, ArrowRight } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import LoginScene from '@/components/LoginScene'

export default function Login() {
  const { entrar } = useAuth()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [a, setA] = useState(false)

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.05fr_1fr]">
      <div className="flex flex-col justify-start lg:justify-between gap-4 sm:gap-6 login-hero theme-dark px-5 pt-5 pb-10 sm:px-10 sm:pt-8 sm:pb-12 lg:p-12 max-lg:relative max-lg:overflow-hidden">
        <LoginScene />
        <div className="flex items-center gap-3">
          <div className="size-8 lg:size-10 rounded-lg bg-brand text-[#140803] grid place-items-center">
            <Fuel className="size-5" strokeWidth={2.2} />
          </div>
          <div className="font-bold text-lg tracking-tight">VICTORIA<span className="text-brand">360</span></div>
        </div>

        <div>
          <h1 className="text-[17px] sm:text-[24px] lg:text-[40px] leading-[1.15] font-bold max-w-lg">
            Cada transporte identificado.<br />
            Cada percurso acompanhado.<br />
            <span className="text-brand">Cada fiscalização registada.</span>
          </h1>
          <p className="hidden lg:block mt-6 text-[15px] text-muted max-w-md">
            Sistema inteligente de rastreamento e fiscalização do transporte de combustíveis, com decisões auditáveis do carregamento à entrega.
          </p>
        </div>

        <div className="hidden lg:block text-xs text-muted">Webtec Solution · Angola · 2026</div>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-12 login-form-side">
        <form
          className="w-full max-w-md card p-7 sm:p-9"
          onSubmit={(e) => {
            e.preventDefault()
            if (!email.trim() || !senha) { setErro('Indique o email e a palavra-passe.'); return }
            setErro('')
            setA(true)
            entrar(email, senha).then((m) => {
              setA(false)
              if (m) setErro(m)
            })
          }}
        >
          <div className="hidden">
            <div className="size-9 rounded-lg bg-brand text-[#140803] grid place-items-center"><Fuel className="size-[18px]" strokeWidth={2.2} /></div>
            <div className="font-bold text-lg">VICTORIA<span className="text-brand">360</span></div>
          </div>

          <h2 className="text-2xl font-bold">Entrar</h2>
          <p className="mt-1.5 text-sm text-muted">Acesso à plataforma de fiscalização.</p>

          <label className="block mt-8">
            <span className="text-xs font-medium text-muted">Correio electrónico</span>
            <input
              type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-line bg-elevated px-3.5 py-3 text-[14px] outline-none focus:border-brand"
            />
          </label>
          <label className="block mt-4">
            <span className="text-xs font-medium text-muted">Palavra-passe</span>
            <input
              type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-line bg-elevated px-3.5 py-3 text-[14px] outline-none focus:border-brand"
            />
          </label>

          {erro && <div className="mt-5 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">{erro}</div>}
          <button type="submit" disabled={a} className="btn btn-primary w-full mt-7 !py-3 !text-[14px]">
            Entrar <ArrowRight className="size-4" />
          </button>
        </form>
      </div>
    </div>
  )
}