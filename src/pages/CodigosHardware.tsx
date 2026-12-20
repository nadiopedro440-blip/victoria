import PageHeader from '@/components/ui/PageHeader'
import Codigos from '@/components/CodigosHardware'
import { useAuth } from '@/lib/auth'

export default function CodigosHardwarePagina() {
  const { user } = useAuth()
  const perfil = user?.perfil
  return (
    <>
      <PageHeader title="Código do hardware" subtitle="ID da unidade e código de associação de cada viatura. Veja o código vigente e gere um novo quando precisar." />
      {perfil === 'admin' || perfil === 'transportadora'
        ? <Codigos so={perfil} />
        : <div className="text-sm text-muted">Esta página é só para o administrador e para a transportadora.</div>}
    </>
  )
}