import { useState, useEffect, Suspense, createContext, useContext } from 'react'
import { Link, useNavigate, useLocation, Outlet } from 'react-router-dom'
import { PageTransition, RouteContentSkeleton } from './PageTransition'

const InsideDashboardLayoutContext = createContext(false)
import { 
  LayoutDashboard, 
  Trophy, 
  Users, 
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
  Wifi,
  PanelLeftClose,
  PanelLeftOpen,
  ArrowLeft
} from 'lucide-react'
import { clearSession } from '../utils/session'

const ROUTE_META = {
  '/dashboard': {
    title: 'Dashboard',
    subtitle: 'Ringkasan aktivitas kompetisi, atlet, dan jadwal FPTI Karanganyar.'
  },
  '/dashboard/broadcast-control': {
    title: 'Broadcast Control',
    subtitle: 'Kelola siaran, atur tampilan, dan pastikan acara berjalan lancar.'
  },
  '/dashboard/competitions': {
    title: 'Manage Competitions',
    subtitle: 'Atur daftar kejuaraan Boulder dan Speed beserta status perlombaan.'
  },
  '/dashboard/climbers': {
    title: 'Data Peserta',
    subtitle: 'Kelola daftar peserta lomba, nomor BIB, dan kategori pertandingan.'
  },
  '/dashboard/athletes': {
    title: 'Manage Athletes',
    subtitle: 'Kelola profil atlet resmi FPTI Karanganyar dan rekam prestasi.'
  },
  '/dashboard/schedules': {
    title: 'Manage Schedules',
    subtitle: 'Atur jadwal babak kualifikasi, semifinal, dan final kejuaraan.'
  },
  '/dashboard/news': {
    title: 'Manage News',
    subtitle: 'Publikasikan berita terbaru, pengumuman resmi, dan liputan kegiatan.'
  },
  '/dashboard/users': {
    title: 'User Management',
    subtitle: 'Kelola akun operator, juri, dan administrator sistem.'
  },
  '/dashboard/settings': {
    title: 'Settings',
    subtitle: 'Konfigurasi pengaturan sistem dan preferensi aplikasi.'
  },
  '/dashboard/judge-interface': {
    title: 'Judge Interface',
    subtitle: 'Panel penilaian juri lapangan untuk kategori Boulder dan Speed.'
  }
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

  const menuItems = [
    { name: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
    { name: 'Broadcast Control', icon: Radio, path: '/dashboard/broadcast-control' },
    { name: 'Manage Competitions', icon: Trophy, path: '/dashboard/competitions' },
    { name: 'Data Peserta', icon: Users, path: '/dashboard/climbers' },
    { name: 'Manage Athletes', icon: Users, path: '/dashboard/athletes' },
    { name: 'Manage Schedules', icon: Calendar, path: '/dashboard/schedules' },
    { name: 'Manage News', icon: Newspaper, path: '/dashboard/news' },
    { name: 'User Management', icon: UserCog, path: '/dashboard/users' },
    { name: 'Settings', icon: Settings, path: '/dashboard/settings' },
  ]

  const quickLinks = [
    { name: 'Judge Interface', icon: Gavel, path: '/dashboard/judge-interface', external: false },
    { name: 'Timer System', icon: Timer, path: '/timersistem', external: true },
  ]

  const activeRouteMeta = ROUTE_META[location.pathname] || {
    title: menuItems.find((item) => item.path === location.pathname)?.name || 'Dashboard',
    subtitle: ''
  }

  if (isNested) {
    return <>{children}</>
  }

  return (
    <InsideDashboardLayoutContext.Provider value={true}>
    <div className={`min-h-screen ${isBroadcastRoute ? 'bg-[#070B14] text-slate-100' : 'bg-[#F3F6FC] text-slate-900'}`}>
      {/* Sidebar (hidden by default on Broadcast Control so studio is full width; opens via drawer button) */}
      <aside
        className={`
          fixed top-0 left-0 h-full w-60 z-50 transition-all duration-300
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
          ${isBroadcastRoute ? '' : `lg:translate-x-0 ${sidebarCollapsed ? 'lg:w-[72px]' : 'lg:w-60'}`}
          bg-gradient-to-b from-[#0F2142] via-[#091832] to-[#0D1E43] text-white
          border-r border-white/10 shadow-2xl overflow-hidden
        `}
      >
        {/* Subtle decorative mountain ridge at bottom of sidebar */}
        <svg
          aria-hidden="true"
          viewBox="0 0 240 120"
          className="pointer-events-none absolute bottom-0 left-0 w-full h-28 opacity-25 text-[#254A8A]"
          preserveAspectRatio="none"
        >
          <path
            fill="currentColor"
            d="M0 120 L0 86 L34 52 L66 76 L108 32 L148 68 L184 44 L240 82 L240 120 Z"
          />
          <path
            fill="#142C57"
            d="M0 120 L0 98 L45 72 L92 92 L138 56 L192 88 L240 70 L240 120 Z"
          />
        </svg>

        <div className="relative z-10 h-full flex flex-col">
          {/* Logo */}
          <div className={`py-3.5 border-b border-white/10 flex items-center ${!isBroadcastRoute && sidebarCollapsed ? 'lg:justify-center lg:px-2 px-4 justify-between' : 'px-4 justify-between'}`}>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-white p-1 ring-2 ring-white/25 flex-shrink-0 overflow-hidden flex items-center justify-center">
                <img
                  src="/logo.jpeg"
                  alt="FPTI"
                  className="w-full h-full object-contain"
                  onError={(e) => {
                    e.target.style.display = 'none'
                  }}
                />
              </div>
              <div className={!isBroadcastRoute && sidebarCollapsed ? 'lg:hidden' : ''}>
                <div className="font-extrabold text-sm tracking-tight text-white leading-tight">FPTI</div>
                <div className="text-[10px] text-slate-400 leading-tight">Karanganyar</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className={`${isBroadcastRoute ? '' : 'lg:hidden'} p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer`}
              aria-label="Tutup menu"
            >
              <X size={17} />
            </button>
          </div>

          {/* Menu Items */}
          <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5 [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,0.25)_transparent]">
            {menuItems.map((item) => {
              const Icon = item.icon
              const isActive = location.pathname === item.path
              const collapsed = !isBroadcastRoute && sidebarCollapsed
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  title={collapsed ? item.name : undefined}
                  onClick={() => setSidebarOpen(false)}
                  className={`
                    flex items-center gap-2.5 py-2 rounded-xl text-[13px] transition-all
                    ${collapsed ? 'lg:justify-center lg:px-2 px-3' : 'px-3'}
                    ${isActive
                      ? 'bg-gradient-to-r from-[#0F6BFF] to-[#1D7EFF] text-white font-semibold shadow-md shadow-blue-600/25'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.06] font-medium'
                    }
                  `}
                >
                  <Icon size={16} className={`flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{item.name}</span>
                </Link>
              )
            })}

            {/* Quick Links Divider */}
            <div className="pt-3 mt-2.5 border-t border-white/10">
              <div className={`px-3 pb-1 text-[10px] font-bold text-slate-400/80 uppercase tracking-widest ${!isBroadcastRoute && sidebarCollapsed ? 'lg:hidden' : ''}`}>
                Quick Links
              </div>
              <div className="space-y-0.5">
                {quickLinks.map((link) => {
                  const Icon = link.icon
                  const isActive = location.pathname === link.path
                  const collapsed = !isBroadcastRoute && sidebarCollapsed
                  if (link.external) {
                    return (
                      <a
                        key={link.path}
                        href={link.path}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={collapsed ? link.name : undefined}
                        className={`flex items-center gap-2.5 py-2 rounded-xl text-[13px] font-medium text-slate-300 hover:text-white hover:bg-white/[0.06] transition-all ${collapsed ? 'lg:justify-center lg:px-2 px-3' : 'px-3'}`}
                      >
                        <Icon size={16} className="flex-shrink-0 text-slate-400" />
                        <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{link.name}</span>
                      </a>
                    )
                  }
                  return (
                    <Link
                      key={link.path}
                      to={link.path}
                      title={collapsed ? link.name : undefined}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center gap-2.5 py-2 rounded-xl text-[13px] transition-all ${
                        collapsed ? 'lg:justify-center lg:px-2 px-3' : 'px-3'
                      } ${
                        isActive
                          ? 'bg-gradient-to-r from-[#0F6BFF] to-[#1D7EFF] text-white font-semibold shadow-md shadow-blue-600/25'
                          : 'text-slate-300 hover:text-white hover:bg-white/[0.06] font-medium'
                      }`}
                    >
                      <Icon size={16} className={`flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                      <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{link.name}</span>
                    </Link>
                  )
                })}
              </div>
            </div>
          </nav>

          {/* Logout & Brand Footer */}
          <div className="px-2.5 py-3 border-t border-white/10 space-y-2 bg-[#08132A]/70 backdrop-blur-sm">
            <button
              type="button"
              onClick={handleLogout}
              title={!isBroadcastRoute && sidebarCollapsed ? 'Logout' : undefined}
              className={`w-full flex items-center gap-2.5 py-2 rounded-xl text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer ${!isBroadcastRoute && sidebarCollapsed ? 'lg:justify-center lg:px-2 px-3' : 'px-3'}`}
            >
              <LogOut size={16} className="flex-shrink-0" />
              <span className={`text-xs font-semibold ${!isBroadcastRoute && sidebarCollapsed ? 'lg:hidden' : ''}`}>Logout</span>
            </button>
            <div className={`px-3 pt-1.5 border-t border-white/5 ${!isBroadcastRoute && sidebarCollapsed ? 'lg:hidden' : ''}`}>
              <div className="text-[11px] font-bold text-slate-300 leading-tight">FPTI Karanganyar</div>
              <div className="text-[10px] text-slate-400 leading-tight">Sport • Solidarity • Achievement</div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className={`${isBroadcastRoute ? 'pl-0' : sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-60'} min-h-screen flex flex-col transition-all duration-300`}>
        {/* Top Navy Gradient Header (hidden on Broadcast Studio because StudioHeaderBar serves as the studio bar) */}
        {!isBroadcastRoute && (
        <header className="sticky top-0 z-30 h-12 bg-gradient-to-r from-[#132B54] via-[#1C3E75] to-[#234B88] text-white border-b border-white/10 shadow-sm">
          <div className="h-full px-4 sm:px-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className={`${isBroadcastRoute ? '' : 'lg:hidden'} p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer transition-colors`}
                aria-label="Buka menu navigasi"
                title="Buka Menu Navigasi"
              >
                <Menu size={19} />
              </button>

              {isBroadcastRoute ? (
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white transition-colors whitespace-nowrap"
                >
                  <ArrowLeft size={14} />
                  <span className="hidden sm:inline">Dashboard</span>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={toggleSidebarCollapsed}
                  className="hidden lg:inline-flex p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
                  title={sidebarCollapsed ? 'Lebarkan Sidebar' : 'Kecilkan Sidebar (Mode Luas)'}
                  aria-label={sidebarCollapsed ? 'Lebarkan Sidebar' : 'Kecilkan Sidebar'}
                >
                  {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
                </button>
              )}

              <span className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-[#0B1B36]/80 border border-white/15 text-[11px] font-bold text-white shadow-inner">
                <span className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.95)] animate-pulse" />
                <span>Live</span>
              </span>

              <span className="text-xs sm:text-sm font-medium text-slate-200 truncate">
                {isBroadcastRoute ? 'Broadcast Studio • FPTI Karanganyar' : 'FPTI Karanganyar'}
              </span>
            </div>

            <div className="flex items-center gap-3">
              {isBroadcastRoute && (
                <div className="hidden md:flex items-center gap-1.5 text-[11px] text-slate-200/85 font-medium">
                  <span>{formatWibDateTime(now)}</span>
                  <Wifi size={13} className="text-emerald-300" />
                </div>
              )}

              {user && (
                <div className="flex items-center gap-2 pl-2 pr-3 py-1 rounded-full bg-white/[0.08] border border-white/15">
                  <div className="w-6 h-6 rounded-full bg-white/15 border border-white/20 flex items-center justify-center">
                    <User size={13} className="text-white" />
                  </div>
                  <div className="hidden sm:block text-left leading-tight">
                    <div className="text-[11px] font-bold text-white">{user.username}</div>
                    <div className="text-[9px] text-slate-300">Administrator</div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>
        )}

        {/* Content Area */}
        <main className={`flex-1 w-full mx-auto ${isBroadcastRoute ? 'max-w-none p-0' : 'max-w-[1600px] px-4 sm:px-6 py-4'}`}>
          {/* Page Title Subheader (hidden on Broadcast Studio to maximize screen workspace) */}
          {!isBroadcastRoute && (
            <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  {activeRouteMeta.title}
                </h1>
                {activeRouteMeta.subtitle && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    {activeRouteMeta.subtitle}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500 font-medium self-start sm:self-auto">
                <span>{formatWibDateTime(now)}</span>
                <Wifi size={14} className="text-slate-400" />
              </div>
            </div>
          )}

          <Suspense fallback={<RouteContentSkeleton variant="dashboard" />}>
            <PageTransition>
              {children || <Outlet />}
            </PageTransition>
          </Suspense>
        </main>
      </div>

      {/* Overlay for drawer (mobile or Broadcast Studio drawer) */}
      {sidebarOpen && (
        <div
          className={`${isBroadcastRoute ? '' : 'lg:hidden'} fixed inset-0 bg-slate-950/60 backdrop-blur-[1px] z-40`}
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
    </InsideDashboardLayoutContext.Provider>
  )
}

export default DashboardLayout

