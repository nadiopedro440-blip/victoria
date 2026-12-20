import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from '@/lib/supabase'
import { carregarDados, limparDados } from '@/lib/dados'

export type Perfil = 'admin' | 'regulador' | 'operador' | 'transportadora' | 'fiscal' | 'fiscalizacao' | 'instalacao' | 'policia' | 'antt' | 'motorista'

export interface Utilizador {
  nome: string
  perfil: Perfil
  entidade: string
}

interface DefPerfil {
  label: string
  nome: string
  entidade: string
  inicio: string
  acesso: string[] | '*'
}

// cada perfil so ve o que precisa para o seu trabalho (a seguranca real esta nas regras da base de dados)
export const PERFIS: Record<Perfil, DefPerfil> = {
  admin: { label: 'Administrador central', nome: 'Administrador', entidade: 'Webtec Solution', inicio: '/', acesso: ['/simulacao', '/fiscalizacao-central', '/', '/aprovacoes', '/alertas', '/hardware', '/transportadoras', '/viaturas', '/motoristas', '/dispositivos', '/locais', '/postos', '/fiscais', '/utilizadores', '/auditoria', '/configuracoes'] },
  regulador: {
    label: 'Regulador (IRDP)', nome: 'Inspector Regulador', entidade: 'IRDP', inicio: '/',
    acesso: ['/simulacao', '/fiscalizacao-central', '/', '/sala-controlo', '/operacoes', '/alertas', '/hardware', '/transportadoras', '/viaturas', '/fiscalizacoes', '/relatorios', '/auditoria', '/consulta'],
  },
  operador: {
    label: 'Operador da central', nome: 'Operador de Turno', entidade: 'Central de monitorização', inicio: '/',
    acesso: ['/', '/mapa', '/operacoes', '/alertas', '/hardware', '/nova-operacao', '/trajetos', '/relatorios'],
  },
  transportadora: {
    label: 'Transportadora', nome: 'Gestor de Frota', entidade: 'Transportadora', inicio: '/',
    acesso: ['/simulacao', '/selos', '/', '/nova-operacao', '/operacoes', '/alertas', '/hardware', '/viaturas', '/motoristas', '/locais', '/registos', '/relatorios'],
  },
  fiscalizacao: { label: 'Fiscalização (central)', nome: 'Chefia de fiscalização', entidade: 'IRDP / Polícia Nacional', inicio: '/fiscalizacao-central', acesso: ['/fiscalizacao-central', '/alertas', '/hardware', '/operacoes'] },
  fiscal: {
    label: 'Fiscal (agente)', nome: 'Fiscal', entidade: 'IRDP', inicio: '/',
    acesso: ['/turno', '/', '/scanner', '/pesagens', '/fiscalizacoes', '/alertas', '/hardware', '/fiscal', '/pontos-pista', '/meu-perfil'],
  },
  instalacao: { label: 'Instalação (origem/destino)', nome: 'Responsável da instalação', entidade: 'Instalação', inicio: '/pesagens', acesso: ['/pesagens', '/operacoes'] },
  policia: { label: 'Polícia Nacional', nome: 'Agente', entidade: 'Polícia Nacional', inicio: '/consulta', acesso: ['/consulta'] },
  antt: { label: 'ANTT', nome: 'Técnico', entidade: 'ANTT', inicio: '/consulta', acesso: ['/consulta'] },
  motorista: { label: 'Motorista', nome: 'Motorista', entidade: 'Transportadora', inicio: '/viagem', acesso: ['/viagem'] },
}

export function podeAceder(perfil: Perfil, caminho: string): boolean {
  const a = PERFIS[perfil].acesso
  if (a === '*') return true
  return a.some((p) => p === caminho || (p !== '/' && caminho.startsWith(p + '/')))
}

interface Ctx {
  user: Utilizador | null
  entrar: (email: string, senha: string) => Promise<string | null>
  logout: () => void
}

const AuthContext = createContext<Ctx | null>(null)
const CHAVE = 'v360_user'

// cópia local só para a interface não piscar ao recarregar; a segurança real está nas regras da base de dados
function lerGuardado(): Utilizador | null {
  try {
    const s = localStorage.getItem(CHAVE)
    if (!s) return null
    const u = JSON.parse(s) as Utilizador
    return u && PERFIS[u.perfil] ? u : null
  } catch {
    return null
  }
}

function guardar(u: Utilizador | null) {
  try {
    if (u) localStorage.setItem(CHAVE, JSON.stringify(u))
    else localStorage.removeItem(CHAVE)
  } catch {
    /* ignorar */
  }
}

async function carregarPerfil(userId: string): Promise<Utilizador | null> {
  const { data, error } = await supabase
    .from('perfis')
    .select('nome, perfil, entidade')
    .eq('user_id', userId)
    .maybeSingle()
  if (error || !data) return null
  const perfil = data.perfil as Perfil
  if (!PERFIS[perfil]) return null
  return { nome: data.nome as string, perfil, entidade: (data.entidade as string | null) ?? PERFIS[perfil].entidade }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Utilizador | null>(lerGuardado)

  useEffect(() => {
    let vivo = true
    supabase.auth.getSession().then(async ({ data }) => {
      if (!vivo) return
      const sessao = data.session
      if (!sessao) {
        guardar(null)
        setUser(null)
        return
      }
      const u = await carregarPerfil(sessao.user.id)
      if (!vivo) return
      guardar(u)
      setUser(u)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === 'SIGNED_OUT') {
        limparDados()
        guardar(null)
        setUser(null)
      }
    })
    return () => {
      vivo = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const value = useMemo<Ctx>(
    () => ({
      user,
      entrar: async (email, senha) => {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha })
        if (error || !data.user) return 'Email ou palavra-passe incorrectos.'
        const u = await carregarPerfil(data.user.id)
        const falha = u ? await carregarDados() : null
        if (falha) {
          await supabase.auth.signOut()
          return falha
        }
        if (!u) {
          await supabase.auth.signOut()
          return 'Esta conta não tem perfil atribuído.'
        }
        guardar(u)
        setUser(u)
        return null
      },
      logout: () => {
        guardar(null)
        setUser(null)
        limparDados()
        void supabase.auth.signOut()
      },
    }),
    [user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): Ctx {
  const c = useContext(AuthContext)
  if (!c) throw new Error('useAuth fora do AuthProvider')
  return c
}