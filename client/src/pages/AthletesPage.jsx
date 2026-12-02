import { useState, useEffect, useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  Search,
  SlidersHorizontal,
  Users,
  GraduationCap,
  Trophy,
  Star,
  LayoutGrid,
  Zap,
  Mountain,
  GitBranch
} from 'lucide-react'
import PublicLayout from '../components/PublicLayout'
import './LandingPage.css'

function CategoryIcon({ category }) {
  const c = (category || '').toLowerCase()
  if (c === 'all') return <LayoutGrid size={13} />
  if (c.includes('speed')) return <Zap size={13} />
  if (c.includes('lead')) return <GitBranch size={13} />
  return <Mountain size={13} />
}

function AthletesPage() {
  const [searchTerm, setSearchTerm] = useState('')
  const [filterCategory, setFilterCategory] = useState('all')
  const [sortAsc, setSortAsc] = useState(false)
  const [athletes, setAthletes] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchAthletes = async () => {
      try {
        const response = await fetch('/api/athletes')
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`)
        }
        const data = await response.json()
        setAthletes(Array.isArray(data) ? data : [])
      } catch (error) {
        console.error('Error fetching athletes:', error)
        setAthletes([])
      } finally {
        setLoading(false)
      }
    }
    fetchAthletes()
  }, [])

  const categories = useMemo(
    () => ['all', ...new Set((athletes || []).map((a) => a?.category).filter(Boolean))],
    [athletes]
  )

  const filteredAthletes = useMemo(() => {
    const searchLower = searchTerm.toLowerCase().trim()
    const list = (athletes || []).filter((athlete) => {
      if (!athlete) return false
      const name = (athlete.name || '').toLowerCase()
      const achievement = (athlete.achievement || '').toLowerCase()
      const school = (athlete.school || '').toLowerCase()
      const matchesSearch =
        !searchLower ||
        name.includes(searchLower) ||
        achievement.includes(searchLower) ||
        school.includes(searchLower)
      const matchesCategory = filterCategory === 'all' || athlete.category === filterCategory
      return matchesSearch && matchesCategory
    })
    if (sortAsc) {
      return [...list].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'id'))
    }
    return list
  }, [athletes, searchTerm, filterCategory, sortAsc])

  return (
    <PublicLayout>
      <div className="bg-[#111114] min-h-screen text-[#F5F5F5] font-body pt-16 flex flex-col selection:bg-[#DC2626] selection:text-white overflow-x-hidden">
        {/* Hero Section */}
        <section className="relative border-b border-white/10 overflow-hidden">
          <div
            className="absolute inset-0 bg-cover bg-right sm:bg-center"
            style={{ backgroundImage: "url('/hero-livescore.jpg')" }}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-[#0F0F13]/95 via-[#0F0F13]/75 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#111114] via-transparent to-[#0E0E12]/55" />
          </div>

          <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10 py-10 sm:py-12">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="max-w-2xl"
            >
              <div className="inline-flex items-center gap-2.5 mb-3">
                <span className="text-[#EF4444] font-black text-sm leading-none">/</span>
                <span className="text-[11px] font-bold tracking-[0.2em] text-zinc-300 uppercase">
                  Squad Kami
                </span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-heading font-black italic text-white leading-none tracking-tight">
                Elite{' '}
                <span className="relative inline-block text-[#FBBF24]">
                  <span>Athletes</span>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 210 18"
                    className="absolute -bottom-2 left-0 w-full h-3.5 text-[#FBBF24]"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M4 12 C60 4, 145 3, 206 9"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </h1>

              <p className="text-zinc-300 text-sm sm:text-base mt-5 max-w-lg leading-relaxed">
                Mengenal lebih dekat para atlet yang mendedikasikan diri untuk mengharumkan nama
                FPTI Karanganyar di kancah nasional dan internasional.
              </p>

              {/* 3 Compact Stat Cards */}
              <div className="flex flex-wrap gap-3 mt-6">
                <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#18181D]/85 backdrop-blur-md border border-white/10 shadow-lg">
                  <Users size={18} className="text-[#EF4444]" />
                  <div>
                    <div className="text-base font-extrabold text-white leading-tight tabular-nums">
                      {athletes.length > 50 ? `${athletes.length}+` : '50+'}
                    </div>
                    <div className="text-[11px] text-zinc-400">Atlet Aktif</div>
                  </div>
                </div>
                <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#18181D]/85 backdrop-blur-md border border-white/10 shadow-lg">
                  <Trophy size={18} className="text-amber-400" />
                  <div>
                    <div className="text-base font-extrabold text-white leading-tight tabular-nums">20+</div>
                    <div className="text-[11px] text-zinc-400">Kejuaraan</div>
                  </div>
                </div>
                <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#18181D]/85 backdrop-blur-md border border-white/10 shadow-lg">
                  <Star size={18} className="text-amber-400" />
                  <div>
                    <div className="text-base font-extrabold text-white leading-tight tabular-nums">10+</div>
                    <div className="text-[11px] text-zinc-400">Tahun Pengalaman</div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Controls Section (Sticky) */}
        <section className="sticky top-[56px] z-30 bg-[#111114]/95 backdrop-blur-md border-b border-white/10 py-4">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:flex-row gap-3.5 items-stretch lg:items-center justify-between">
              {/* Search & Sort */}
              <div className="flex items-center gap-2.5 w-full lg:max-w-md">
                <div className="relative flex-1 group">
                  <Search
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500 group-focus-within:text-amber-400 transition-colors pointer-events-none"
                  />
                  <input
                    type="text"
                    placeholder="Cari atlet atau prestasi..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-[#18181D] border border-white/10 rounded-xl text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-400/60 transition-colors text-xs sm:text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setSortAsc((v) => !v)}
                  title={sortAsc ? 'Urutkan: A–Z (Aktif)' : 'Urutkan Nama A–Z'}
                  aria-label="Urutkan atlet"
                  className={`p-2.5 rounded-xl border transition-colors cursor-pointer flex-shrink-0 ${
                    sortAsc
                      ? 'bg-amber-400 border-amber-400 text-slate-950'
                      : 'bg-[#18181D] hover:bg-[#202028] border-white/10 text-zinc-300'
                  }`}
                >
                  <SlidersHorizontal size={16} />
                </button>
              </div>

              {/* Filter Buttons */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0 scrollbar-hide">
                {categories.map((cat) => {
                  const active = filterCategory === cat
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFilterCategory(cat)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border cursor-pointer ${
                        active
                          ? 'bg-[#FBBF24] text-slate-950 border-[#FBBF24] shadow-md shadow-amber-500/20'
                          : 'bg-[#18181D] text-zinc-300 border-white/10 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      <CategoryIcon category={cat} />
                      <span>{cat === 'all' ? 'Semua Squad' : cat}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Athletes Grid */}
        <section className="relative flex-1 py-10 sm:py-12 overflow-hidden">
          {/* Decorative red mountain ridge bottom-right */}
          <svg
            aria-hidden="true"
            viewBox="0 0 600 180"
            className="pointer-events-none absolute right-0 bottom-0 w-[420px] sm:w-[540px] h-44 text-[#DC2626]/20"
            preserveAspectRatio="none"
          >
            <path
              fill="currentColor"
              d="M40 180 L190 85 L285 135 L425 28 L600 115 L600 180 Z"
            />
          </svg>

          <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {Array.from({ length: 8 }, (_, idx) => (
                  <div
                    key={`ath-page-skel-${idx}`}
                    className="h-[340px] rounded-2xl border border-white/10 bg-[#18181D] p-5 flex flex-col justify-end gap-2.5"
                  >
                    <div className="skeleton-shimmer-dark h-5 w-3/4" />
                    <div className="skeleton-shimmer-dark h-3.5 w-1/2" />
                    <div className="skeleton-shimmer-dark h-3.5 w-2/3" />
                  </div>
                ))}
              </div>
            ) : filteredAthletes.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed border-white/15 rounded-2xl bg-[#16161B]">
                <div className="bg-white/5 p-5 rounded-full mb-5">
                  <Users className="text-zinc-500" size={40} />
                </div>
                <h3 className="text-lg font-heading font-extrabold text-white uppercase tracking-wider mb-2">
                  Tidak ada atlet ditemukan
                </h3>
                <p className="text-zinc-400 text-sm max-w-md mb-6">
                  Coba ubah kata kunci pencarian atau kategori filter Anda.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('')
                    setFilterCategory('all')
                  }}
                  className="px-5 py-2.5 bg-[#FBBF24] hover:bg-amber-300 text-slate-950 text-xs font-bold uppercase tracking-wider rounded-xl transition-colors cursor-pointer"
                >
                  Reset Filter
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {filteredAthletes.map((athlete, index) => (
                  <motion.div
                    key={athlete?.id || `athlete-${index}`}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: Math.min(index * 0.04, 0.3), duration: 0.45 }}
                    className="group relative h-[350px] rounded-2xl bg-[#18181D] border border-white/10 hover:border-amber-400/50 transition-all duration-300 overflow-hidden shadow-xl"
                  >
                    {/* Studio backdrop + red top-right corner accent */}
                    <div className="absolute inset-0 bg-gradient-to-b from-[#D4D6DC] via-[#8E929B] to-[#141418]" />
                    <div
                      aria-hidden="true"
                      className="absolute top-0 right-0 w-16 h-8 bg-gradient-to-br from-[#EF4444] to-[#B91C1C] z-10 opacity-90"
                      style={{ clipPath: 'polygon(18% 0, 100% 0, 100% 100%, 0 42%)' }}
                    />

                    {/* Athlete Portrait */}
                    <img
                      src={
                        athlete?.image
                          ? athlete.image.startsWith('http') || athlete.image.startsWith('/')
                            ? athlete.image
                            : `/${athlete.image}`
                          : `data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="800" height="600"%3E%3Crect fill="%2326272e" width="800" height="600"/%3E%3Ctext fill="%239ca3af" font-family="Arial" font-weight="bold" font-size="24" x="50%25" y="45%25" text-anchor="middle" dominant-baseline="middle"%3ENO PHOTO%3C/text%3E%3C/svg%3E`
                      }
                      alt={athlete?.name || 'Athlete'}
                      className="relative z-0 w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                      onError={(e) => {
                        const athleteName = athlete?.name || 'NO PHOTO'
                        e.target.src = `data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="800" height="600"%3E%3Crect fill="%2326272e" width="800" height="600"/%3E%3Ctext fill="%239ca3af" font-family="Arial" font-weight="bold" font-size="24" x="50%25" y="45%25" text-anchor="middle" dominant-baseline="middle"%3E${encodeURIComponent(athleteName)}%3C/text%3E%3C/svg%3E`
                      }}
                    />

                    {/* Bottom Dark Gradient Overlay */}
                    <div className="absolute inset-0 z-10 bg-gradient-to-t from-[#111115] via-[#111115]/70 to-transparent" />

                    {/* Content */}
                    <div className="absolute inset-x-0 bottom-0 z-20 p-4 sm:p-5">
                      <h3 className="text-lg font-heading font-extrabold text-white leading-snug line-clamp-2 group-hover:text-amber-300 transition-colors">
                        {athlete?.name || 'Unknown Athlete'}
                      </h3>

                      <div className="mt-2 space-y-1.5">
                        <div className="flex items-center gap-2 text-zinc-300 text-xs">
                          <GraduationCap size={13} className="text-amber-400 flex-shrink-0" />
                          <span className="truncate">{athlete.school || 'FPTI Academy'}</span>
                        </div>
                        <div className="flex items-start gap-2 text-xs">
                          <Trophy size={13} className="text-amber-400 mt-0.5 flex-shrink-0" />
                          <p className="text-zinc-200 font-semibold leading-snug line-clamp-2">
                            {athlete.achievement || 'Atlet Muda Berbakat'}
                          </p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Unified Footer */}
        <footer className="bg-[#0B0B0E] border-t border-white/10 py-6 text-zinc-400">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-white p-1 ring-1 ring-amber-400/40 flex items-center justify-center overflow-hidden">
                <img src="/logo.jpeg" alt="FPTI Karanganyar" className="w-full h-full object-contain" />
              </div>
              <div className="leading-tight">
                <div className="text-xs font-extrabold text-white">FPTI Karanganyar</div>
                <div className="text-[11px] text-zinc-400">Federasi Panjat Tebing Indonesia</div>
              </div>
            </div>
            <p className="text-xs text-zinc-500">
              &copy; {new Date().getFullYear()} FPTI Karanganyar. All rights reserved.
            </p>
          </div>
        </footer>
      </div>
    </PublicLayout>
  )
}

export default AthletesPage