import {
  LayoutDashboard, Map as MapIcon, Route as RouteIcon, BellRing,
  Building2, Truck, Users, Cpu, MapPin, ShieldCheck, ClipboardCheck, ScanLine,
  FileText, ScrollText, Settings, Plus, Scale, QrCode, Search, UserCog, BadgeCheck,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  description: string
}
export interface NavGroup {
  title: string
  items: NavItem[]
}

export const NAV: NavGroup[] = [
  {
    title: 'Operação',
    items: [
      { to: '/', label: 'Painel', icon: LayoutDashboard, description: 'Visão geral das operações, alertas e fiscalizações.' },
      { to: '/mapa', label: 'Pista e postos', icon: MapIcon, description: 'Posição dos camiões nos pontos lidos e postos de controlo.' },
      { to: '/operacoes', label: 'Operações', icon: RouteIcon, description: 'Operações de transporte e relatório da viagem.' },
      { to: '/alertas', label: 'Alertas e ocorrências', icon: BellRing, description: 'Anomalias detectadas e ocorrências em tratamento.' },
    ],
  },
  {
    title: 'Cadastros',
    items: [
      { to: '/transportadoras', label: 'Transportadoras', icon: Building2, description: 'Registo e licenciamento das transportadoras.' },
      { to: '/viaturas', label: 'Viaturas', icon: Truck, description: 'Camiões-cisterna, matrícula, chassis e equipamento associado.' },
      { to: '/motoristas', label: 'Motoristas', icon: Users, description: 'Motoristas autorizados e histórico de operações.' },
      { to: '/dispositivos', label: 'Dispositivos', icon: Cpu, description: 'Equipamentos embarcados e firmware.' },
    ],
  },
  {
    title: 'Fiscalização',
    items: [
      { to: '/scanner', label: 'Scanner', icon: ScanLine, description: 'QR da operação ou matrícula, selos, inspecção e autorização.' },
      { to: '/pesagens', label: 'Pesagens', icon: Scale, description: 'Pesagem de saída, de posto e de destino.' },
      { to: '/selos', label: 'Selos QR', icon: QrCode, description: 'Aplicação e consulta dos selos por operação.' },
      { to: '/postos', label: 'Postos de controlo', icon: MapPin, description: 'Postos fixos e estado operacional.' },
      { to: '/fiscais', label: 'Fiscais', icon: ShieldCheck, description: 'Agentes e responsabilidade.' },
      { to: '/fiscalizacoes', label: 'Fiscalizações', icon: ClipboardCheck, description: 'Registos de fiscalização e autorização de continuidade.' },
    ],
  },
  {
    title: 'Consulta',
    items: [
      { to: '/consulta', label: 'Consulta', icon: Search, description: 'Consulta de operações por matrícula ou código. Cada consulta fica registada.' },
    ],
  },
  {
    title: 'Sistema',
    items: [
      { to: '/relatorios', label: 'Relatórios', icon: FileText, description: 'Relatórios operacionais.' },
      { to: '/auditoria', label: 'Auditoria', icon: ScrollText, description: 'Histórico de acções e consultas.' },
      { to: '/utilizadores', label: 'Utilizadores', icon: UserCog, description: 'Contas e perfis de acesso.' },
      { to: '/aprovacoes', label: 'Aprovações', icon: BadgeCheck, description: 'Aprovar viaturas (depois de o hardware comunicar) e motoristas pedidos pelas transportadoras.' },
      { to: '/registos', label: 'Registos', icon: Plus, description: 'Criar cadastros, rotas, pontos da pista, operações e chaves.' },
      { to: '/configuracoes', label: 'Configurações', icon: Settings, description: 'Tolerâncias e limites dos alertas.' },
    ],
  },
]

export const ALL_ITEMS: NavItem[] = NAV.flatMap((g) => g.items)