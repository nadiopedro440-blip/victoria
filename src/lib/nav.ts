import {
  LayoutDashboard, Map as MapIcon, Route as RouteIcon, BellRing,
  Building2, Truck, Users, Cpu, MapPin, ShieldCheck, ClipboardCheck, ScanLine,
  FileText, ScrollText, Settings, Activity, Gauge, History, Crosshair, Medal,
  Radar, Hexagon, ListChecks, Flame, Fingerprint, Lock, FileCheck, FileSearch, Bot, Leaf,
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
    title: 'Centro de comando',
    items: [
      { to: '/sala', label: 'Sala de situação', icon: Radar, description: 'Ecrã de comando com mapa, indicadores e rotação automática das viaturas de maior risco.' },
      { to: '/casos', label: 'Centro de casos', icon: ListChecks, description: 'Quadro de ocorrências com prazos (SLA), responsável e escalonamento.' },
      { to: '/zonas', label: 'Zonas de risco', icon: Hexagon, description: 'Cercos geográficos com alerta de entrada e saída das viaturas.' },
      { to: '/calor', label: 'Mapa de calor', icon: Flame, description: 'Quando e onde há mais anomalias, e cobertura dos postos por turno.' },
    ],
  },
  {
    title: 'Inteligência',
    items: [
      { to: '/telemetria', label: 'Telemetria ao vivo', icon: Activity, description: 'Sensores do equipamento embarcado e reacção do motor de risco em tempo real.' },
      { to: '/risco', label: 'Simulador de risco', icon: Gauge, description: 'Pontuação de risco explicável e cenários what-if.' },
      { to: '/replay', label: 'Replay de viagem', icon: History, description: 'Reconstituição da viagem com mapa e eventos.' },
      { to: '/interceptacao', label: 'Interceptação assistida', icon: Crosshair, description: 'Postos à frente no percurso, tempo de chegada e pré-alerta ao fiscal.' },
      { to: '/conformidade', label: 'Conformidade', icon: Medal, description: 'Pontuação das transportadoras e prioridade de fiscalização.' },
      { to: '/eficiencia', label: 'Eficiência e previsão', icon: Leaf, description: 'Hora prevista de chegada, consumo e CO₂ estimados por viagem.' },
      { to: '/assistente', label: 'Assistente', icon: Bot, description: 'Perguntas em linguagem natural sobre viaturas, alertas, postos e transportadoras.' },
    ],
  },
  {
    title: 'Confiança e documentos',
    items: [
      { to: '/identidade', label: 'Anti-clonagem', icon: Fingerprint, description: 'Detecção de matrículas clonadas por viagem impossível e chassis inconsistente.' },
      { to: '/selos', label: 'Selos electrónicos', icon: Lock, description: 'Cadeia de custódia dos compartimentos verificada em cada posto.' },
      { to: '/manifestos', label: 'Manifestos digitais', icon: FileCheck, description: 'Emissão e verificação de manifestos com selo SHA-256.' },
      { to: '/dossie', label: 'Dossiê probatório', icon: FileSearch, description: 'Documento imprimível por operação com selo digital do conteúdo.' },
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
    title: 'Sistema',
    items: [
      { to: '/relatorios', label: 'Relatórios', icon: FileText, description: 'Relatórios operacionais e de conciliação.' },
      { to: '/auditoria', label: 'Auditoria', icon: ScrollText, description: 'Histórico imutável de acções e decisões.' },
      { to: '/configuracoes', label: 'Configurações', icon: Settings, description: 'Utilizadores, perfis, tolerâncias e parâmetros.' },
    ],
  },
]

export const ALL_ITEMS: NavItem[] = NAV.flatMap((g) => g.items)