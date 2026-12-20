import { ALL_ITEMS, type NavGroup, type NavItem } from '@/lib/nav'

const grupo = (title: string, caminhos: string[]): NavGroup => ({
  title,
  items: caminhos.map((c) => ALL_ITEMS.find((i) => i.to === c)).filter((i): i is NavItem => Boolean(i)),
})

export const NAV_ADMIN: NavGroup[] = [
  grupo('Geral', ['/', '/simulacao', '/aprovacoes', '/alertas']),
  grupo('Pessoas', ['/utilizadores', '/fiscais', '/motoristas']),
  grupo('Frota', ['/transportadoras', '/viaturas', '/dispositivos']),
  grupo('Rede', ['/locais', '/postos']),
  grupo('Sistema', ['/auditoria', '/configuracoes']),
]