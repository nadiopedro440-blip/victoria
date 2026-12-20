import { Box,
  Activity,
  CalendarClock,
  MapPin,
  LayoutDashboard, Map as MapIcon, Route as RouteIcon, BellRing,
  Building2, Truck, Users, Cpu, ShieldCheck, ClipboardCheck, ScanLine,
  FileText, ScrollText, Settings, Plus, Scale, QrCode, Search, UserCog, BadgeCheck, Flag, Navigation, Radar,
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
      { to: '/', label: 'Painel', icon: LayoutDashboard, description: 'Visão geral das operações e dos alertas.' },
      { to: '/viagem', label: 'A minha viagem', icon: Navigation, description: 'A sua operação, o trajeto e a confirmação como condutor.' },
      { to: '/sala-controlo', label: 'Sala de controlo', icon: Radar, description: 'Monitorização e rastreamento em tempo real. Só leitura, com código de acesso.' },
      { to: '/simulacao', label: 'Simulação 3D', icon: Box, description: 'Simulação 3D de uma operação, do terminal ao destino, com ocorrências simuladas.' },
      { to: '/mapa', label: 'Mapa e pista', icon: MapIcon, description: 'Trajeto em tempo real e posição nos pontos lidos.' },
      { to: '/nova-operacao', label: 'Nova operação', icon: Plus, description: 'Escolher viatura, origem, destino e rota, e criar a operação.' },
      { to: '/operacoes', label: 'Operações', icon: RouteIcon, description: 'Operações de transporte e relatório da viagem.' },
      { to: '/hardware', label: 'Hardware', icon: Activity, description: 'GPS, rede e sensores reportados pelas unidades.' },
      { to: '/alertas', label: 'Alertas', icon: BellRing, description: 'Anomalias detectadas e ocorrências em tratamento.' },
    ],
  },
  {
    title: 'Cadastros',
    items: [
      { to: '/transportadoras', label: 'Transportadoras', icon: Building2, description: 'Registo e licenciamento das transportadoras.' },
      { to: '/viaturas', label: 'Viaturas', icon: Truck, description: 'Frota, estado do hardware e motorista de cada viatura.' },
      { to: '/codigos-hardware', label: 'Código do hardware', icon: Truck, description: 'ID da unidade e código de associação do equipamento.' },
      { to: '/motoristas', label: 'Motoristas', icon: Users, description: 'Motoristas, viatura atribuída e conta de acesso.' },
      { to: '/dispositivos', label: 'Dispositivos', icon: Cpu, description: 'Equipamentos embarcados e firmware.' },
      { to: '/locais', label: 'Locais', icon: Flag, description: 'Origens e destinos com localização no mapa.' },
      { to: '/trajetos', label: 'Trajetos', icon: MapIcon, description: 'Rotas autorizadas desenhadas no mapa.' },
    ],
  },
  {
    title: 'Fiscalização',
    items: [
      { to: '/fiscalizacao-central', label: 'Fiscalização', icon: ShieldCheck, description: 'Central: fiscais, agentes por posto e monitorização.' },
      { to: '/meu-perfil', label: 'O meu perfil', icon: UserCog, description: 'Os seus dados de agente (NIP, patente, unidade).' },
      { to: '/scanner', label: 'Scanner', icon: ScanLine, description: 'QR da operação ou matrícula, selos, inspecção e autorização.' },
      { to: '/pontos-pista', label: 'Pontos da pista', icon: MapPin, description: 'Etiquetas RFID da pista e posto a que pertencem.' },
      { to: '/turno', label: 'O meu turno', icon: CalendarClock, description: 'A sua escala e o registo de entrada.' },
      { to: '/pesagens', label: 'Pesagens', icon: Scale, description: 'Pesagem de saída, de posto e de destino.' },
      { to: '/selos', label: 'Selos QR', icon: QrCode, description: 'Aplicação e consulta dos selos por operação.' },
      { to: '/postos', label: 'Postos de controlo', icon: ShieldCheck, description: 'Postos de controlo e fiscais, com pesquisa no mapa.' },
      { to: '/fiscalizacoes', label: 'Fiscalizações', icon: ClipboardCheck, description: 'Registos de fiscalização.' },
    ],
  },
  {
    title: 'Consulta',
    items: [
      { to: '/consulta', label: 'Consulta', icon: Search, description: 'Consulta por matrícula ou código. Cada consulta fica registada.' },
    ],
  },
  {
    title: 'Sistema',
    items: [
      { to: '/aprovacoes', label: 'Aprovações', icon: BadgeCheck, description: 'Aprovar viaturas e motoristas pedidos pelas transportadoras.' },
      { to: '/relatorios', label: 'Relatórios', icon: FileText, description: 'Relatórios operacionais.' },
      { to: '/auditoria', label: 'Auditoria', icon: ScrollText, description: 'Histórico de acções e consultas.' },
      { to: '/utilizadores', label: 'Utilizadores', icon: UserCog, description: 'Contas e perfis de acesso.' },
      { to: '/registos', label: 'Registos', icon: Plus, description: 'Registar transportadoras e gerar o código da sala de controlo.' },
      { to: '/configuracoes', label: 'Configurações', icon: Settings, description: 'Tolerâncias e limites dos alertas.' },
    ],
  },
]

export const ALL_ITEMS: NavItem[] = NAV.flatMap((g) => g.items)