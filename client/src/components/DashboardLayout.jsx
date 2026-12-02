import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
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
  ChevronDown,
  Wifi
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
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [user, setUser] = useState(null)
  const [now, setNow] = useState(() => new Date())
  const navigate = useNavigate()
  const location = useLocation()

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

  return (
    <div className="min-h-screen bg-[#F3F6FC] text-slate-900">
      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 h-full w-60 z-40 transition-transform duration-300
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
          lg:translate-x-0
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
          <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-white/10 p-0.5 ring-2 ring-white/25 flex-shrink-0 overflow-hidden">
                <img
                  src="/logo.jpeg"
                  alt="FPTI"
                  className="w-full h-full rounded-full object-cover"
                  onError={(e) => {
                    e.target.style.display = 'none'
                  }}
                />
              </div>
              <div>
                <div className="font-extrabold text-sm tracking-tight text-white leading-tight">FPTI</div>
                <div className="text-[11px] text-slate-400 leading-tight">Karanganyar</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
              aria-label="Tutup menu"
            >
              <X size={18} />
            </button>
          </div>

          {/* Menu Items */}
          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon
              const isActive = location.pathname === item.path
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className={`
                    flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] transition-all
                    ${isActive
                      ? 'bg-gradient-to-r from-[#0F6BFF] to-[#1D7EFF] text-white font-semibold shadow-lg shadow-blue-600/30'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.06] font-medium'
                    }
                  `}
                >
                  <Icon size={17} className={isActive ? 'text-white' : 'text-slate-400'} />
                  <span className="truncate">{item.name}</span>
                </Link>
              )
            })}

            {/* Quick Links Divider */}
            <div className="pt-4 mt-4 border-t border-white/10">
              <div className="px-3.5 pb-1.5 text-[10px] font-bold text-slate-400/80 uppercase tracking-widest">
                Quick Links
              </div>
              <div className="space-y-1">
                {quickLinks.map((link) => {
                  const Icon = link.icon
                  const isActive = location.pathname === link.path
                  if (link.external) {
                    return (
                      <a
                        key={link.path}
                        href={link.path}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium text-slate-300 hover:text-white hover:bg-white/[0.06] transition-all"
                      >
                        <Icon size={17} className="text-slate-400" />
                        <span className="truncate">{link.name}</span>
                      </a>
                    )
                  }
                  return (
                    <Link
                      key={link.path}
                      to={link.path}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] transition-all ${
                        isActive
                          ? 'bg-gradient-to-r from-[#0F6BFF] to-[#1D7EFF] text-white font-semibold shadow-lg shadow-blue-600/30'
                          : 'text-slate-300 hover:text-white hover:bg-white/[0.06] font-medium'
                      }`}
                    >
                      <Icon size={17} className={isActive ? 'text-white' : 'text-slate-400'} />
                      <span className="truncate">{link.name}</span>
                    </Link>
                  )
                })}
              </div>
            </div>
          </nav>

          {/* User Info & Logout */}
          <div className="px-3 pt-3 pb-4 border-t border-white/10 space-y-2 bg-[#08132A]/60 backdrop-blur-sm">
            {user && (
              <div className="flex items-center gap-2.5 px-3 py-1.5">
                <div className="w-7 h-7 rounded-full bg-white/10 border border-white/15 flex items-center justify-center flex-shrink-0">
                  <User size={14} className="text-slate-200" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{user.username}</div>
                  <div className="text-[10px] text-slate-400 leading-tight">Administrator</div>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              <LogOut size={16} />
              <span className="text-xs font-semibold">Logout</span>
            </button>
            <div className="px-3 pt-2 border-t border-white/5">
              <div className="text-[11px] font-bold text-slate-300">FPTI Karanganyar</div>
              <div className="text-[10px] text-slate-400">Sport • Solidarity • Achievement</div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="lg:pl-60 min-h-screen flex flex-col">
        {/* Top Navy Gradient Header */}
        <header className="sticky top-0 z-30 h-14 bg-gradient-to-r from-[#132B54] via-[#1C3E75] to-[#234B88] text-white border-b border-white/10 shadow-sm">
          <div className="h-full px-4 sm:px-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="lg:hidden p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Buka menu navigasi"
              >
                <Menu size={20} />
              </button>

              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0B1B36]/80 border border-white/15 text-xs font-bold text-white shadow-inner">
                <span className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.95)] animate-pulse" />
                <span>Live</span>
              </span>

              <span className="text-xs sm:text-sm font-medium text-slate-200 truncate">
                FPTI Karanganyar
              </span>
            </div>

            <div className="flex items-center gap-3">
              {user && (
                <div className="flex items-center gap-2.5 pl-2 pr-1 py-1 rounded-full bg-white/[0.06] border border-white/10">
                  <div className="w-7 h-7 rounded-full bg-white/15 border border-white/20 flex items-center justify-center">
                    <User size={14} className="text-white" />
                  </div>
                  <div className="hidden sm:block text-left leading-tight">
                    <div className="text-xs font-bold text-white">{user.username}</div>
                    <div className="text-[10px] text-slate-300">Administrator</div>
                  </div>
                  <ChevronDown size={14} className="hidden sm:block text-slate-300 mr-1" />
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Content Area */}
        <main className="flex-1 px-4 sm:px-6 py-5 max-w-[1600px] w-full mx-auto">
          {/* Page Title Subheader */}
          <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                {activeRouteMeta.title}
              </h1>
              {activeRouteMeta.subtitle && (
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  {activeRouteMeta.subtitle}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500 font-medium self-start sm:self-auto">
              <span>{formatWibDateTime(now)}</span>
              <Wifi size={14} className="text-slate-400" />
            </div>
          </div>

          {children}
        </main>
      </div>

      {/* Overlay for mobile */}
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-slate-950/60 backdrop-blur-[1px] z-30"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  )
}

export default DashboardLayout

