import { createContext, useContext, Suspense, useState, useEffect } from 'react'
import { Outlet, Link, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Home, Trophy, FileText, Users, MoreHorizontal, Radio, Info, Phone, User, X } from 'lucide-react'
import Navbar from './Navbar'
import { PageTransition, RouteContentSkeleton } from './PageTransition'

const InsidePublicLayoutContext = createContext(false)

function MobileBottomNav() {
  const location = useLocation()
  const [moreOpen, setMoreOpen] = useState(false)

  useEffect(() => {
    setMoreOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!moreOpen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMoreOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [moreOpen])

  const isMoreRoute = ['/live-score-selector', '/live-score', '/speed-score', '/tentang', '/kontak', '/login'].includes(location.pathname)

  const tabs = [
    { label: 'Beranda', href: '/', icon: Home, active: location.pathname === '/' },
    { label: 'Lomba', href: '/jadwal', icon: Trophy, active: location.pathname === '/jadwal' },
    { label: 'Berita', href: '/berita', icon: FileText, active: location.pathname.startsWith('/berita') },
    { label: 'Atlet', href: '/atlet', icon: Users, active: location.pathname === '/atlet' },
  ]

  const moreLinks = [
    { label: 'Live Score', href: '/live-score-selector', icon: Radio },
    { label: 'Tentang Kami', href: '/tentang', icon: Info },
    { label: 'Kontak', href: '/kontak', icon: Phone },
    { label: 'Login Admin / Juri', href: '/login', icon: User },
  ]

  return (
    <div className="lg:hidden">
      <AnimatePresence>
        {moreOpen && (
          <>
            <motion.div
              key="more-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setMoreOpen(false)}
              className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px]"
            />
            <motion.div
              key="more-sheet"
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="fixed bottom-24 right-3 left-3 z-50 rounded-2xl bg-[#16171D]/95 backdrop-blur-xl border border-white/15 p-3 shadow-2xl"
              role="dialog"
              aria-label="Menu Lainnya"
            >
              <div className="flex items-center justify-between px-2 pb-2 mb-2 border-b border-white/10">
                <span className="text-xs font-bold tracking-widest uppercase text-zinc-400">Menu Lainnya</span>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  aria-label="Tutup menu lainnya"
                  className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {moreLinks.map((item) => {
                  const Icon = item.icon
                  const active = location.pathname === item.href
                  return (
                    <Link
                      key={item.href}
                      to={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-red-500/20 border-red-500/45 text-white'
                          : 'bg-white/[0.04] border-white/10 text-zinc-200 hover:bg-white/10'
                      }`}
                    >
                      <Icon size={16} className={active ? 'text-red-400' : 'text-amber-400'} />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  )
                })}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <nav
        aria-label="Mobile Quick Navigation"
        className="fixed bottom-3 inset-x-3 z-50 rounded-[26px] bg-[#14151B]/92 backdrop-blur-xl border border-white/[0.14] shadow-[0_18px_45px_rgba(0,0,0,0.75)] p-1.5"
      >
        <div className="grid grid-cols-5 items-center gap-1">
          {tabs.map((tab) => {
            const Icon = tab.icon
            return (
              <Link
                key={tab.href}
                to={tab.href}
                aria-current={tab.active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-[20px] transition-all duration-200 ${
                  tab.active
                    ? 'bg-gradient-to-b from-[#8B1D24]/65 to-[#3D0C11]/75 border border-red-500/40 text-white shadow-[0_4px_16px_rgba(220,38,38,0.22)]'
                    : 'border border-transparent text-zinc-300 hover:text-white'
                }`}
              >
                <Icon size={19} strokeWidth={tab.active ? 2.3 : 1.8} />
                <span className="text-[11px] font-medium leading-none">{tab.label}</span>
              </Link>
            )
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            aria-label="Lainnya"
            className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-[20px] transition-all duration-200 cursor-pointer ${
              moreOpen || isMoreRoute
                ? 'bg-gradient-to-b from-[#8B1D24]/65 to-[#3D0C11]/75 border border-red-500/40 text-white shadow-[0_4px_16px_rgba(220,38,38,0.22)]'
                : 'border border-transparent text-zinc-300 hover:text-white'
            }`}
          >
            <MoreHorizontal size={19} strokeWidth={moreOpen || isMoreRoute ? 2.3 : 1.8} />
            <span className="text-[11px] font-medium leading-none">Lainnya</span>
          </button>
        </div>
      </nav>
    </div>
  )
}

function PublicLayout({ children }) {
  const isNested = useContext(InsidePublicLayoutContext)
  if (isNested) {
    return <>{children}</>
  }

  return (
    <InsidePublicLayoutContext.Provider value={true}>
      <div className="min-h-screen bg-[#0B0C10]">
        <Navbar />
        <main className="pb-24 lg:pb-0">
          <Suspense fallback={<RouteContentSkeleton variant="public" />}>
            <PageTransition>
              {children || <Outlet />}
            </PageTransition>
          </Suspense>
        </main>
        <MobileBottomNav />
      </div>
    </InsidePublicLayoutContext.Provider>
  )
}

export default PublicLayout

