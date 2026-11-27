import type { LucideIcon } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'

interface Props {
  title: string
  description: string
  icon: LucideIcon
}

export default function Placeholder({ title, description, icon: Icon }: Props) {
  return (
    <>
      <PageHeader title={title} subtitle={description} />
      <div className="card grid place-items-center text-center min-h-[380px] p-10">
        <div>
          <div className="mx-auto size-12 rounded-xl grid place-items-center text-brand bg-brand/10">
            <Icon className="size-6" strokeWidth={1.7} />
          </div>
          <h3 className="mt-5 text-lg font-semibold">{title}</h3>
          <p className="mt-1.5 max-w-sm text-sm text-muted">{description}</p>
          <span className="badge badge-neutral mt-5">Em construção</span>
        </div>
      </div>
    </>
  )
}