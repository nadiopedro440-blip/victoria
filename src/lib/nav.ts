import {
  LayoutDashboard, Map as MapIcon, Route as RouteIcon, BellRing,
  Building2, Truck, Users, Cpu, MapPin, ShieldCheck, ClipboardCheck, ScanLine,
  FileText, ScrollText, Settings, FileCheck, Plus, UserPlus,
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
      { to: '/', label: 'Painel', icon: LayoutDashboard, description: 'Visão geral das operações, alertas e fiscalizações em tempo real.' },
      { to: '/mapa', label: 'Mapa operacional', icon: MapIcon, description: 'Viaturas, percursos autorizados, postos de controlo e anomalias.' },
      { to: '/operacoes', label: 'Operações', icon: RouteIcon, description: 'Operações de transporte, manifestos digitais e linha temporal.' },
      { to: '/alertas', label: 'Alertas e ocorrências', icon: BellRing, description: 'Anomalias detectadas e ocorrências em tratamento.' },
    ],
  },
  {
    title: 'Cadastros',
    items: [
      { to: '/transportadoras', label: 'Transportadoras', icon: Building2, description: 'Registo e licenciamento das transportadoras.' },
      { to: '/viaturas', label: 'Viaturas', icon: Truck, description: 'Camiões-cisterna, matrícula, chassis e equipamento associado.' },
      { to: '/motoristas', label: 'Motoristas', icon: Users, description: 'Motoristas autorizados e histórico de operações.' },
      { to: '/dispositivos', label: 'Dispositivos IoT', icon: Cpu, description: 'Equipamentos embarcados, firmware e integridade.' },
    ],
  },
  {
    title: 'Fiscalização',
    items: [
      { to: '/scanner', label: 'Scanner de matrícula', icon: ScanLine, description: 'Consulta de matrícula, verificação da operação e autorização de continuidade.' },
      { to: '/postos', label: 'Postos de controlo', icon: MapPin, description: 'Postos fixos, raio de validação e estado operacional.' },
      { to: '/fiscais', label: 'Fiscais', icon: ShieldCheck, description: 'Agentes, turnos, permissões e responsabilidade.' },
      { to: '/fiscalizacoes', label: 'Fiscalizações', icon: ClipboardCheck, description: 'Registos de fiscalização e autorização de continuidade.' },
    ],
  },
  {
    title: 'Documentos',
    items: [
      { to: '/manifestos', label: 'Manifestos digitais', icon: FileCheck, description: 'Emissão e verificação de manifestos com selo SHA-256.' },
    ],
  },
  {
    title: 'Sistema',
    items: [
      { to: '/relatorios', label: 'Relatórios', icon: FileText, description: 'Relatórios operacionais e de conciliação.' },
      { to: '/auditoria', label: 'Auditoria', icon: ScrollText, description: 'Histórico imutável de acções e decisões.' },
      { to: '/registos', label: 'Registos', icon: Plus, description: 'Criar transportadoras, viaturas, motoristas, dispositivos, postos, fiscais e perfis.' },
      { to: '/utilizadores', label: 'Utilizadores', icon: UserPlus, description: 'Criar contas de acesso e atribuir perfis.' },
      { to: '/configuracoes', label: 'Configurações', icon: Settings, description: 'Utilizadores, perfis, tolerâncias e parâmetros.' },
    ],
  },
]

export const ALL_ITEMS: NavItem[] = NAV.flatMap((g) => g.items)