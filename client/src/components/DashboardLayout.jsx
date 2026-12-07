import { useState, useEffect, useRef, Suspense, createContext, useContext } from 'react'
import { Link, useNavigate, useLocation, Outlet } from 'react-router-dom'
import { PageTransition, RouteContentSkeleton } from './PageTransition'
import {
  LayoutDashboard,
  Trophy,
  ClipboardList,
  Award,
  UserCog,
  Settings,
  LogOut,
  Menu,
  X,
  Timer,
  Gavel,
  Calendar,
  Newspaper,
  Radio,
  User,
  PanelLeftClose,
  PanelLeftOpen,
  ExternalLink
} from 'lucide-react'
import { clearSession } from '../utils/session'

const InsideDashboardLayoutContext = createContext(false)

const NAV_GROUPS = [
  {
    label: 'Ringkasan',
    items: [
      { name: 'Dasbor', icon: LayoutDashboard, path: '/dashboard' }
    ]
  },
  {
    label: 'Operasional',
    items: [
      { name: 'Studio Siaran', icon: Radio, path: '/dashboard/broadcast-control' },
      { name: 'Kompetisi', icon: Trophy, path: '/dashboard/competitions' },
      { name: 'Data Peserta', icon: ClipboardList, path: '/dashboard/climbers' },
      { name: 'Jadwal', icon: Calendar, path: '/dashboard/schedules' },
      { name: 'Penjurian', icon: Gavel, path: '/dashboard/judge-interface' },
      { name: 'Timer Sistem', icon: Timer, path: '/timersistem', external: true }
    ]
  },
  {
    label: 'Administrasi',
    items: [
      { name: 'Direktori Atlet', icon: Award, path: '/dashboard/athletes' },
      { name: 'Berita', icon: Newspaper, path: '/dashboard/news' },
      { name: 'Pengguna', icon: UserCog, path: '/dashboard/users' },
      { name: 'Pengaturan', icon: Settings, path: '/dashboard/settings' }
    ]
  }
]

const ROLE_LABELS = {
  admin: 'Administrator',
  judge: 'Juri',
  timer: 'Operator Timer'
}

function formatWibDateTime(date) {
  const datePart = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta'
  }).format(date)
  const timePart = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta'
  })
    .format(date)
    .replace('.', ':')
  return `${datePart} • ${timePart} WIB`
}

function DashboardLayout({ children }) {
  const isNested = useContext(InsideDashboardLayoutContext)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('fpti_sidebar_collapsed') === 'true'
    } catch {
      return false
    }
  })
  const [user, setUser] = useState(null)
  const [now, setNow] = useState(() => new Date())
  const menuTriggerRef = useRef(null)
  const navigate = useNavigate()
  const location = useLocation()
  const isBroadcastRoute = location.pathname === '/dashboard/broadcast-control'

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem('fpti_sidebar_collapsed', String(next))
      } catch {
        // ignore storage errors
      }
      return next
    })
  }

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!sidebarOpen) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false)
        menuTriggerRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [sidebarOpen])

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await fetch('/api/check-auth', {
          credentials: 'include'
        })
        if (response.status === 429) {
          console.warn('Rate limited on auth check, continuing anyway')
          return
        }
        const data = await response.json()
        if (data.authenticated) {
          setUser(data.user)
        } else {
          navigate('/login', { replace: true })
        }
      } catch (error) {
        console.error('Auth check error:', error)
        if (!error.message.includes('Too many')) {
          navigate('/login', { replace: true })
        }
      }
    }
    checkAuth()
  }, [navigate])

  const handleLogout = async () => {
    try {
      clearSession()
      await fetch('/api/logout', {
        method: 'POST',
        credentials: 'include'
      })
      navigate('/login', { replace: true })
    } catch (error) {
      console.error('Logout error:', error)
      navigate('/login', { replace: true })
    }
  }

  const activeNavItem = NAV_GROUPS.flatMap((g) => g.items).find((item) => item.path === location.pathname)

  if (isNested) {
    return <>{children}</>
  }

  const collapsed = !isBroadcastRoute && sidebarCollapsed
  const roleLabel = user?.role ? ROLE_LABELS[user.role] || user.role : 'Operator'

  return (
    <InsideDashboardLayoutContext.Provider value={true}>
      <div
        className={`min-h-screen ${
          isBroadcastRoute ? 'bg-[#070B14] text-slate-100' : 'admin-shell bg-[#F1F5F9] text-slate-900'
        }`}
      >
        {/* Sidebar */}
        <aside
          aria-label="Navigasi admin"
          aria-hidden={!sidebarOpen && isBroadcastRoute ? true : undefined}
          className={`
            fixed top-0 left-0 h-full w-60 z-50 transition-all duration-200
            ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
            ${isBroadcastRoute ? '' : `lg:translate-x-0 ${collapsed ? 'lg:w-[72px]' : 'lg:w-60'}`}
            bg-gradient-to-b from-[#0F172A] to-[#0B1120] text-slate-200 border-r border-slate-800/90 shadow-xl flex flex-col
          `}
        >
          {/* Brand Header */}
          <div
            className={`h-14 border-b border-slate-800 flex items-center shrink-0 ${
              collapsed ? 'lg:justify-center lg:px-2 px-4 justify-between' : 'px-4 justify-between'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-white p-0.5 border border-slate-700 shrink-0 overflow-hidden flex items-center justify-center">
                <img
                  src="/logo.jpeg"
                  alt="Logo FPTI Karanganyar"
                  className="w-full h-full object-contain rounded-full"
                  onError={(e) => {
                    e.target.style.display = 'none'
                  }}
                />
              </div>
              <div className={collapsed ? 'lg:hidden' : 'min-w-0'}>
                <div className="font-bold text-sm tracking-tight text-white leading-tight truncate">
                  FPTI Karanganyar
                </div>
                <div className="text-[11px] text-slate-400 leading-tight truncate">
                  Panel Administrasi
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSidebarOpen(false)
                menuTriggerRef.current?.focus()
              }}
              className={`${isBroadcastRoute ? '' : 'lg:hidden'} p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer`}
              aria-label="Tutup menu"
            >
              <X size={17} />
            </button>
          </div>

          {/* Navigation Groups */}
          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5 [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,0.25)_transparent]">
            {NAV_GROUPS.map((group) => (
              <div key={group.label}>
                <div
                  className={`px-2.5 pb-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider ${
                    collapsed ? 'lg:hidden' : ''
                  }`}
                >
                  {group.label}
                </div>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon
                    const isActive = location.pathname === item.path
                    const baseClasses = `flex items-center gap-2.5 min-h-[40px] rounded-lg text-sm transition-colors ${
                      collapsed ? 'lg:justify-center lg:px-2 px-3' : 'px-3'
                    } ${
                      isActive
                        ? 'bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] text-white font-semibold shadow-sm shadow-blue-950/40'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800/80 font-medium'
                    }`

                    if (item.external) {
                      return (
                        <a
                          key={item.path}
                          href={item.path}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={collapsed ? item.name : undefined}
                          className={baseClasses}
                        >
                          <Icon size={17} className="shrink-0 text-slate-400" />
                          <span className={`truncate flex-1 ${collapsed ? 'lg:hidden' : ''}`}>
                            {item.name}
                          </span>
                          <ExternalLink
                            size={13}
                            className={`shrink-0 text-slate-400 ${collapsed ? 'lg:hidden' : ''}`}
                          />
                        </a>
                      )
                    }

                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        title={collapsed ? item.name : undefined}
                        aria-current={isActive ? 'page' : undefined}
                        aria-label={collapsed ? item.name : undefined}
                        onClick={() => setSidebarOpen(false)}
                        className={baseClasses}
                      >
                        <Icon
                          size={17}
                          className={`shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`}
                        />
                        <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{item.name}</span>
                      </Link>
                    )
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* Logout Footer */}
          <div className="px-3 py-3 border-t border-slate-800 shrink-0">
            <button
              type="button"
              onClick={handleLogout}
              title={collapsed ? 'Keluar' : undefined}
              className={`w-full flex items-center gap-2.5 min-h-[40px] rounded-lg text-sm font-medium text-rose-300 hover:text-rose-200 hover:bg-rose-500/10 transition-colors cursor-pointer ${
                collapsed ? 'lg:justify-center lg:px-2 px-3' : 'px-3'
              }`}
            >
              <LogOut size={17} className="shrink-0" />
              <span className={collapsed ? 'lg:hidden' : ''}>Keluar</span>
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <div
          className={`${
            isBroadcastRoute ? 'pl-0' : collapsed ? 'lg:pl-[72px]' : 'lg:pl-60'
          } min-h-screen flex flex-col transition-all duration-200`}
        >
          {/* Clean Topbar (hidden on Broadcast Studio because StudioHeaderBar serves as the studio bar) */}
          {!isBroadcastRoute && (
            <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-sm border-b border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)] text-slate-900">
              <div className="h-full px-4 sm:px-6 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    ref={menuTriggerRef}
                    type="button"
                    onClick={() => setSidebarOpen(!sidebarOpen)}
                    className="lg:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer transition-colors"
                    aria-label="Buka menu navigasi"
                    aria-expanded={sidebarOpen}
                  >
                    <Menu size={19} />
                  </button>

                  <button
                    type="button"
                    onClick={toggleSidebarCollapsed}
                    className="hidden lg:inline-flex p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer transition-colors"
                    title={collapsed ? 'Lebarkan Sidebar' : 'Ringkaskan Sidebar'}
                    aria-label={collapsed ? 'Lebarkan Sidebar' : 'Ringkaskan Sidebar'}
                  >
                    {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
                  </button>

                  <div className="flex items-center gap-2 text-sm min-w-0">
                    <span className="font-semibold text-slate-900 truncate">FPTI Karanganyar</span>
                    {activeNavItem && (
                      <>
                        <span className="text-slate-300 hidden sm:inline">/</span>
                        <span className="text-slate-600 truncate hidden sm:inline">
                          {activeNavItem.name}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="hidden md:block text-xs font-medium text-slate-600 admin-num">
                    {formatWibDateTime(now)}
                  </div>

                  {user && (
                    <div className="flex items-center gap-2.5 pl-2 pr-3 py-1 rounded-full bg-slate-100 border border-slate-200">
                      <div className="w-7 h-7 rounded-full bg-white border border-slate-200 flex items-center justify-center">
                        <User size={14} className="text-slate-700" />
                      </div>
                      <div className="hidden sm:block text-left leading-tight">
                        <div className="text-xs font-semibold text-slate-900">{user.username}</div>
                        <div className="text-[11px] text-slate-600">{roleLabel}</div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </header>
          )}

          {/* Content Area */}
          <main
            className={`flex-1 w-full mx-auto ${
              isBroadcastRoute ? 'max-w-none p-0' : 'max-w-[1440px] px-3.5 sm:px-6 py-4 sm:py-6'
            }`}
          >
            <Suspense fallback={<RouteContentSkeleton variant="dashboard" />}>
              <PageTransition>{children || <Outlet />}</PageTransition>
            </Suspense>
          </main>
        </div>

        {/* Overlay for mobile or Broadcast Studio drawer */}
        {sidebarOpen && (
          <div
            className={`${isBroadcastRoute ? '' : 'lg:hidden'} fixed inset-0 bg-slate-950/50 z-40`}
            onClick={() => {
              setSidebarOpen(false)
              menuTriggerRef.current?.focus()
            }}
          />
        )}
      </div>
    </InsideDashboardLayoutContext.Provider>
  )
}

export default DashboardLayout
