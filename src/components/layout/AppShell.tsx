import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Fuel, Menu, Search, X, ChevronRight, LogOut, Smartphone } from 'lucide-react'
import clsx from 'clsx'
import { NAV, ALL_ITEMS, type NavGroup } from '@/lib/nav'
import { NAV_ADMIN } from '@/lib/navAdmin'
import { PERFIS, podeAceder, useAuth } from '@/lib/auth'
import CommandPalette from '@/components/CommandPalette'
import ContaModal from '@/components/ContaModal'
import NotificacoesSino from '@/components/NotificacoesSino'

function Brand() {
  return (
    <div className="flex items-center gap-3 px-5 h-14 border-b border-line">
      <div className="size-8 rounded-md bg-brand text-[#140803] grid place-items-center">
        <Fuel className="size-4" strokeWidth={2.2} />
      </div>
      <div className="font-bold text-[14.5px] tracking-tight">
        VICTORIA<span className="text-brand">360</span>
      </div>
    </div>
  )
}

function SidebarContent({ nav, movel, onNavigate }: { nav: NavGroup[]; movel: boolean; onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <Brand />
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {nav.map((group) => (
          <div key={group.title}>
            <div className="px-3 mb-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted/70">{group.title}</div>
            <div className="space-y-px">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    clsx(
                      'group flex items-center gap-3 rounded-md px-3 py-[7px] text-[13px] font-medium transition-colors',
                      isActive
                        ? 'bg-ink/[0.07] text-ink shadow-[inset_2px_0_0_var(--color-brand)]'
                        : 'text-muted hover:bg-ink/[0.04] hover:text-ink',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <item.icon className={clsx('size-4 shrink-0', isActive ? 'text-brand' : 'text-muted group-hover:text-ink')} strokeWidth={1.8} />
                      <span className="truncate">{item.label}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="px-4 py-3 border-t border-line text-xs space-y-3">
        {movel && (
          <Link to="/fiscal" onClick={onNavigate} className="btn w-full !justify-start">
            <Smartphone className="size-4 text-brand" /> Abrir Scanner
          </Link>
        )}
        <div className="text-[11px] text-muted/60">v0.1</div>
      </div>
    </div>
  )
}

function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  const tz = 'Africa/Luanda'
  const date = new Intl.DateTimeFormat('pt-PT', { weekday: 'short', day: '2-digit', month: 'short', timeZone: tz }).format(now)
  const time = new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: tz }).format(now)
  return (
    <div className="hidden xl:block text-right leading-tight">
      <div className="font-mono text-[12.5px] font-medium tnum">{time}</div>
      <div className="text-[11px] text-muted capitalize">{date}</div>
    </div>
  )
}

export default function AppShell() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const [conta, setConta] = useState(false)
  const { pathname } = useLocation()

  const perfil = user!.perfil
  const nav = useMemo(
    () => (perfil === 'admin' ? NAV_ADMIN : NAV).map((g) => ({ ...g, items: g.items.filter((i) => podeAceder(perfil, i.to)) })).filter((g) => g.items.length > 0),
    [perfil],
  )
  const movel = podeAceder(perfil, '/fiscal')

  const current = ALL_ITEMS.find((i) => (i.to === '/' ? pathname === '/' : pathname.startsWith(i.to)))
  const group = (perfil === 'admin' ? NAV_ADMIN : NAV).find((g) => current && g.items.includes(current))
  const iniciais = user!.nome.split(' ').map((p) => p[0]).slice(0, 2).join('')

  return (
    <div className="min-h-full">
      <CommandPalette />
      <ContaModal open={conta} onClose={() => setConta(false)} />
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-60 theme-dark bg-surface border-r border-line z-30">
        <SidebarContent nav={nav} movel={movel} />
      </aside>

      {open && (
        <div className="lg:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 theme-dark bg-surface border-r border-line">
            <button className="absolute right-3 top-4 text-muted" onClick={() => setOpen(false)} aria-label="Fechar menu">
              <X className="size-5" />
            </button>
            <SidebarContent nav={nav} movel={movel} onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-60 min-h-screen flex flex-col">
        <header className="sticky top-0 z-20 h-14 flex items-center gap-4 px-4 lg:px-8 bg-surface border-b border-line">
          <button className="lg:hidden text-muted" onClick={() => setOpen(true)} aria-label="Abrir menu">
            <Menu className="size-5" />
          </button>
          <div className="flex items-center gap-1.5 text-[13px] text-muted min-w-0">
            <span className="hidden sm:inline">{group?.title ?? 'Operação'}</span>
            <ChevronRight className="size-3.5 hidden sm:block" />
            <span className="text-ink font-medium truncate">{current?.label ?? 'VICTORIA360'}</span>
          </div>

          <div className="ml-auto flex items-center gap-4">
            <div className="hidden md:flex items-center gap-2.5 rounded-lg border border-line bg-elevated px-3 py-1.5 w-72 text-muted">
              <Search className="size-4" />
              <input
                readOnly onFocus={(e) => { e.currentTarget.blur(); window.dispatchEvent(new Event('v360:paleta')) }} placeholder="Pesquisar matrícula, operação…"
                className="bg-transparent outline-none !shadow-none w-full text-ink placeholder:text-muted text-[13px]"
              />
              <span className="kbd">Ctrl K</span>
            </div>
            <NotificacoesSino />
            <Clock />
            <div className="flex items-center gap-2.5 pl-4 border-l border-line">
              <button type="button" onClick={() => setConta(true)} title="A minha conta" aria-label="A minha conta" className="size-8 rounded-full bg-elevated border border-line grid place-items-center text-[11px] font-semibold text-muted hover:border-brand">{iniciais}</button>
              <div className="hidden xl:block leading-tight">
                <div className="text-[13px] font-semibold">{user!.nome}</div>
                <div className="text-[11px] text-muted">{PERFIS[perfil].label} · {user!.entidade}</div>
              </div>
              <button className="btn !px-2.5 !py-1.5" onClick={logout} aria-label="Terminar sessão" title="Terminar sessão">
                <LogOut className="size-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 w-full max-w-[1600px] mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}