import { useAuth } from '@/lib/auth'
import RelatoriosCentral from '@/pages/RelatoriosCentral'
import RelatoriosTransportadora from '@/components/RelatoriosTransportadora'

export default function Relatorios() {
  const { user } = useAuth()
  return user?.perfil === 'transportadora' ? <RelatoriosTransportadora /> : <RelatoriosCentral />
}