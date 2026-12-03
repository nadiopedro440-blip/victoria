import { useMemo, useState, type ReactNode } from 'react'
import { Search } from 'lucide-react'
import EstadoVazio from './EstadoVazio'
import { podeAceder, useAuth } from '@/lib/auth'

export interface Column<T> {
  header: string
  cell: (row: T) => ReactNode
  className?: string
}

interface Props<T> {
  rows: T[]
  columns: Column<T>[]
  getKey: (row: T) => string
  searchText?: (row: T) => string
  searchPlaceholder?: string
  onRowClick?: (row: T) => void
  filters?: ReactNode
  empty?: string
}

export default function DataTable<T>({
  rows, columns, getKey, searchText, searchPlaceholder = 'Pesquisar…', onRowClick, filters, empty,
}: Props<T>) {
  const { user } = useAuth()
  const podeRegistar = user ? podeAceder(user.perfil, '/registos') : false
  const [q, setQ] = useState('')
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s || !searchText) return rows
    return rows.filter((r) => searchText(r).toLowerCase().includes(s))
  }, [q, rows, searchText])

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-line">
        {searchText && (
          <div className="flex items-center gap-2.5 rounded-lg border border-line bg-elevated px-3 py-2 w-full sm:w-80 text-muted focus-within:border-brand">
            <Search className="size-4" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={searchPlaceholder}
              className="bg-transparent outline-none !shadow-none w-full text-ink placeholder:text-muted text-[13px]"
            />
          </div>
        )}
        {filters}
        <div className="ml-auto text-xs text-muted tnum">{filtered.length} registo(s)</div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead>
            <tr className="border-b border-line">
              {columns.map((c) => (
                <th key={c.header} className={`px-4 py-2.5 ${c.className ?? ''}`}>{c.header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr
                key={getKey(r)}
                onClick={onRowClick ? () => onRowClick(r) : undefined}
                className={`border-b border-line/70 last:border-0 ${onRowClick ? 'cursor-pointer' : ''}`}
              >
                {columns.map((c) => (
                  <td key={c.header} className={`px-4 py-2.5 align-middle ${c.className ?? ''}`}>{c.cell(r)}</td>
                ))}
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={columns.length}>
                  {rows.length === 0 ? (
                    <EstadoVazio
                      titulo={empty ?? 'Ainda não há registos'}
                      texto="Os registos criados aparecem aqui."
                      acao={podeRegistar ? { label: 'Ir para Registos', to: '/registos' } : undefined}
                    />
                  ) : (
                    <EstadoVazio titulo="Nenhum resultado" texto="Experimente outra pesquisa." />
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}