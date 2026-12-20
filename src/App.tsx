import type { ComponentType } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import AppShell from '@/components/layout/AppShell'
import Placeholder from '@/pages/Placeholder'
import Login from '@/pages/Login'
import EntregaPublica from '@/pages/EntregaPublica'
import { ALL_ITEMS } from '@/lib/nav'
import { PERFIS, podeAceder, useAuth } from '@/lib/auth'
import { useDados } from '@/lib/dados'

const modulos = import.meta.glob<{ default: ComponentType }>('./pages/*.tsx', { eager: true })
const pagina = (nome: string): ComponentType | undefined => modulos[`./pages/${nome}.tsx`]?.default

const ROTAS: Record<string, string> = {
  '/': 'Dashboard',
  '/mapa': 'Mapa',
  '/operacoes': 'Operacoes',
  '/alertas': 'Alertas',
  '/transportadoras': 'Transportadoras',
  '/viaturas': 'Viaturas',
  '/motoristas': 'Motoristas',
  '/dispositivos': 'Dispositivos',
  '/scanner': 'Scanner',
  '/postos': 'PostosFiscais',
  '/fiscais': 'Fiscais',
  '/fiscalizacoes': 'Fiscalizacoes',
  '/relatorios': 'Relatorios',
  '/auditoria': 'Auditoria',
  '/configuracoes': 'Configuracoes',
  '/selos': 'Selos',
  '/registos': 'Registos',
  '/simulacao': 'Simulacao',
  '/hardware': 'Hardware',
  '/turno': 'Turno',
  '/pontos-pista': 'PontosPista',
  '/fiscalizacao-central': 'FiscalizacaoCentral',
  '/meu-perfil': 'PerfilFiscal',
  '/sala-controlo': 'SalaControlo',
  '/nova-operacao': 'NovaOperacao',
  '/trajetos': 'Trajetos',
  '/locais': 'Locais',
  '/viagem': 'MinhaViagem',
  '/aprovacoes': 'Aprovacoes',
  '/consulta': 'Consulta',
  '/pesagens': 'Pesagens',
  '/utilizadores': 'Utilizadores',
}

export default function App() {
  const { user } = useAuth()
  useDados()
  const { pathname } = useLocation()
  if (pathname.startsWith('/entrega/')) return <EntregaPublica />
  if (!user) return <Login />

  const inicio = PERFIS[user.perfil].inicio
  const negar = <Navigate to={inicio} replace />
  const Detalhe = pagina('OperacaoDetalhe')
  const Movel = pagina('FiscalMovel')

  return (
    <Routes>
      <Route path="/fiscal" element={podeAceder(user.perfil, '/fiscal') && Movel ? <Movel /> : negar} />
      <Route element={<AppShell />}>
        {ALL_ITEMS.map((item) => {
          const Comp = pagina(ROTAS[item.to])
          const conteudo = Comp ? <Comp /> : <Placeholder title={item.label} description={item.description} icon={item.icon} />
          const element = podeAceder(user.perfil, item.to) ? conteudo : negar
          return item.to === '/'
            ? <Route key={item.to} index element={element} />
            : <Route key={item.to} path={item.to} element={element} />
        })}
        {Detalhe && <Route path="operacoes/:id" element={podeAceder(user.perfil, '/operacoes') ? <Detalhe /> : negar} />}
      </Route>
      <Route path="*" element={negar} />
    </Routes>
  )
}
