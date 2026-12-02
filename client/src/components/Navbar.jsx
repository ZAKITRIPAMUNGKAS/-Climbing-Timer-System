import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Menu, X, User } from 'lucide-react'

function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const location = useLocation()
  const isBoulderLive = location.pathname === '/live-score'
  const isScorePage = isBoulderLive || location.pathname === '/speed-score'
  const isLanding = location.pathname === '/'
  const isLinkActive = (href) =>
    location.pathname === href ||
    (href === '/live-score-selector' && isScorePage) ||
    (href === '/berita' && location.pathname.startsWith('/berita/'))

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 24)
    }
    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => {
    setIsMenuOpen(false)
  }, [location])

  useEffect(() => {
    if (!isMenuOpen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isMenuOpen])

  const navLinks = [
    { name: 'Beranda', href: '/' },
    { name: 'Tentang', href: '/tentang' },
    { name: 'Atlet', href: '/atlet' },
    { name: 'Jadwal', href: '/jadwal' },
    { name: 'Live Score', href: '/live-score-selector' },
    { name: 'Berita', href: '/berita' },
    { name: 'Kontak', href: '/kontak' },
  ]

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled || isMenuOpen
          ? 'bg-[#0B0C10]/92 backdrop-blur-xl shadow-xl border-b border-white/10 py-3'
          : isLanding
          ? 'bg-gradient-to-b from-[#0B0C10]/85 via-[#0B0C10]/45 to-transparent border-b border-transparent py-3.5'
          : 'bg-[#0B0C10]/80 backdrop-blur-md border-b border-white/5 py-3.5'
      }`}
    >
      <nav
        aria-label="Primary"
        className={`container mx-auto px-4 sm:px-6 lg:px-8 flex justify-between items-center gap-4 ${isBoulderLive ? 'min-[860px]:w-[calc(100%_-_3.75rem)] min-[860px]:max-w-[80rem] min-[860px]:px-4' : ''}`}
      >
        {/* Logo Branding */}
        <Link to="/" className="flex items-center gap-3 group flex-shrink-0">
          <div className="w-10 h-10 rounded-full bg-white p-1 ring-2 ring-amber-400/55 group-hover:ring-amber-400 transition-all shadow-[0_0_16px_rgba(245,158,11,0.28)] flex items-center justify-center overflow-hidden">
            <img
              src="/logo.jpeg"
              alt="FPTI Karanganyar"
              className="w-full h-full object-contain"
              onError={(e) => {
                e.target.style.display = 'none'
              }}
            />
          </div>
          <div className="flex flex-col leading-none">
            <span className="font-heading font-black text-base text-white tracking-tight">
              FPTI
            </span>
            <span className="text-[10px] text-zinc-300 font-semibold uppercase tracking-[0.22em] mt-0.5">
              Karanganyar
            </span>
          </div>
        </Link>

        {/* Desktop Menu */}
        <div className={`hidden lg:flex items-center gap-5 xl:gap-7 ${isBoulderLive ? 'min-[860px]:flex' : ''}`}>
          {navLinks.map((link) => {
            const isActive = isLinkActive(link.href)
            return (
              <Link
                key={link.name}
                to={link.href}
                aria-current={isActive ? 'page' : undefined}
                className={`text-xs xl:text-sm font-medium transition-colors duration-200 relative py-1 ${
                  isActive ? (isBoulderLive ? 'text-[#ff526b] font-semibold' : 'text-amber-400 font-semibold') : 'text-zinc-300 hover:text-white'
                }`}
              >
                {link.name}
                {isActive && (
                  <span className="absolute -bottom-0.5 left-0 w-full h-[2px] rounded-full bg-current" />
                )}
              </Link>
            )
          })}
        </div>

        {/* Desktop Login Pill + Mobile Toggle */}
        <div className="flex items-center gap-3">
          <Link
            to="/login"
            className={`hidden lg:inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#DC2626] to-[#B91C1C] hover:brightness-110 text-white rounded-lg transition-all shadow-lg shadow-red-600/25 font-bold text-xs ${isBoulderLive ? 'min-[860px]:inline-flex' : ''}`}
          >
            <User size={14} />
            <span>Login</span>
          </Link>

          <button
            type="button"
            aria-label={isMenuOpen ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-nav-drawer"
            className={`lg:hidden p-2 rounded-lg text-white hover:text-amber-400 hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${isBoulderLive ? 'min-[860px]:hidden' : ''}`}
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </nav>

      {/* Mobile Dropdown Menu */}
      {isMenuOpen && (
        <div
          id="mobile-nav-drawer"
          className={`lg:hidden bg-[#0E0F14]/98 backdrop-blur-xl border-t border-white/10 ${isBoulderLive ? 'min-[860px]:hidden' : ''}`}
        >
          <div className="container mx-auto px-4 sm:px-6 py-4 space-y-1.5">
            {navLinks.map((link) => {
              const isActive = isLinkActive(link.href)
              return (
                <Link
                  key={link.name}
                  to={link.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={`block py-2.5 px-3 text-sm font-medium transition-colors rounded-lg ${
                    isActive
                      ? (isBoulderLive ? 'text-[#ff526b] bg-red-500/10 font-semibold' : 'text-amber-400 bg-amber-400/10 font-semibold')
                      : 'text-zinc-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {link.name}
                </Link>
              )
            })}
            <Link
              to="/login"
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#DC2626] to-[#B91C1C] text-white rounded-lg hover:brightness-110 transition-all font-bold text-sm mt-3"
            >
              <User size={16} />
              <span>Login</span>
            </Link>
          </div>
        </div>
      )}
    </header>
  )
}

export default Navbar

