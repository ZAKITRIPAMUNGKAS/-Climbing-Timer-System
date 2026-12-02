import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Trophy,
  Timer,
  Radio,
  Users,
  LayoutGrid,
  Mountain,
  GitBranch,
  Search,
  SlidersHorizontal,
  ArrowRight
} from 'lucide-react'
import PublicLayout from '../components/PublicLayout'

function CardMountainAccent() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 240 110"
      preserveAspectRatio="none"
      className="pointer-events-none absolute right-0 bottom-0 h-24 w-44 text-amber-500/[0.11] group-hover:text-amber-400/[0.18] transition-colors"
    >
      <path
        fill="currentColor"
        d="M35 110 L92 48 L128 74 L178 18 L240 68 L240 110 Z"
      />
      <path
        fill="currentColor"
        opacity="0.6"
        d="M85 110 L135 66 L168 88 L210 42 L240 76 L240 110 Z"
      />
    </svg>
  )
}

function LiveScoreSelectorPage() {
  const [boulderCompetitions, setBoulderCompetitions] = useState([])
  const [speedCompetitions, setSpeedCompetitions] = useState([])
  const [athleteCount, setAthleteCount] = useState(0)
  const [activeCategory, setActiveCategory] = useState('all') // 'all' | 'boulder' | 'lead' | 'speed'
  const [searchQuery, setSearchQuery] = useState('')
  const [sortByName, setSortByName] = useState(false)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    fetchCompetitions()
  }, [])

  const fetchCompetitions = async () => {
    try {
      const [boulderRes, speedRes, athletesRes] = await Promise.all([
        fetch('/api/competitions'),
        fetch('/api/speed-competitions'),
        fetch('/api/athletes').catch(() => null)
      ])

      if (boulderRes.ok) {
        const data = await boulderRes.json()
        setBoulderCompetitions(Array.isArray(data) ? data.filter((c) => c.status === 'active') : [])
      }

      if (speedRes.ok) {
        const data = await speedRes.json()
        setSpeedCompetitions(Array.isArray(data) ? data.filter((c) => c.status !== 'finished') : [])
      }

      if (athletesRes && athletesRes.ok) {
        const athData = await athletesRes.json()
        if (Array.isArray(athData)) setAthleteCount(athData.length)
      }
    } catch (error) {
      console.error('Error fetching competitions:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleBoulderClick = (competitionId) => {
    navigate(`/live-score?competition=${competitionId}`)
  }

  const handleSpeedClick = (competitionId, round) => {
    navigate(`/speed-score?competition=${competitionId}&round=${round}`)
  }

  const leadCompetitions = useMemo(
    () => boulderCompetitions.filter((c) => /\blead\b/i.test(c.name || '')),
    [boulderCompetitions]
  )

  const pureBoulderCompetitions = useMemo(
    () => boulderCompetitions.filter((c) => !/\blead\b/i.test(c.name || '')),
    [boulderCompetitions]
  )

  const allCompetitions = useMemo(() => {
    const combined = [
      ...pureBoulderCompetitions.map((c) => ({ ...c, type: 'boulder' })),
      ...leadCompetitions.map((c) => ({ ...c, type: 'lead' })),
      ...speedCompetitions.map((c) => ({ ...c, type: 'speed' }))
    ]
    return combined
  }, [pureBoulderCompetitions, leadCompetitions, speedCompetitions])

  const filteredCompetitions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = allCompetitions.filter((comp) => {
      if (activeCategory !== 'all' && comp.type !== activeCategory) return false
      if (q && !(comp.name || '').toLowerCase().includes(q)) return false
      return true
    })
    if (sortByName) {
      return [...list].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'id'))
    }
    return list
  }, [allCompetitions, activeCategory, searchQuery, sortByName])

  return (
    <PublicLayout>
      <div className="min-h-screen bg-[#111114] text-[#F5F5F5] font-body pt-16 overflow-x-hidden selection:bg-[#DC2626] selection:text-white flex flex-col">
        {/* --- HERO BANNER --- */}
        <section className="relative border-b border-white/10 overflow-hidden">
          {/* Background climbing photo + dark editorial vignette */}
          <div
            className="absolute inset-0 bg-cover bg-right sm:bg-center"
            style={{ backgroundImage: "url('/hero-livescore.jpg')" }}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-[#0F0F13]/95 via-[#0F0F13]/65 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#111114] via-transparent to-[#0E0E12]/55" />
          </div>

          <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10 py-10 sm:py-12">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#991B1B]/80 border border-red-500/40 text-[11px] font-bold tracking-[0.14em] text-red-100 uppercase mb-4 shadow">
                <Radio size={13} className="text-red-300 animate-pulse" />
                <span>Live Scoring</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-heading font-black italic text-white leading-none tracking-tight">
                Live{' '}
                <span className="relative inline-block">
                  <span>Score</span>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 180 18"
                    className="absolute -bottom-2 left-0 w-full h-3.5 text-amber-400"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M4 12 C55 4, 125 3, 176 9"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </h1>

              <p className="text-zinc-300 text-sm sm:text-base mt-5 max-w-lg leading-relaxed">
                Pantau hasil pertandingan panjat tebing FPTI Karanganyar secara real-time,
                cepat, dan akurat.
              </p>

              {/* 3 Glass KPI Cards */}
              <div className="flex flex-wrap gap-3 mt-6">
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#18181D]/85 backdrop-blur-md border border-amber-500/25 shadow-lg min-w-[165px]">
                  <div className="w-9 h-9 rounded-lg bg-amber-400/10 border border-amber-400/25 flex items-center justify-center flex-shrink-0">
                    <Trophy size={18} className="text-amber-400" />
                  </div>
                  <div>
                    <div className="text-lg font-extrabold text-white leading-tight tabular-nums">
                      {loading ? '—' : allCompetitions.length}
                    </div>
                    <div className="text-[11px] text-zinc-400">Kategori Lomba</div>
                  </div>
                </div>

                <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#18181D]/85 backdrop-blur-md border border-amber-500/25 shadow-lg min-w-[155px]">
                  <div className="w-9 h-9 rounded-lg bg-amber-400/10 border border-amber-400/25 flex items-center justify-center flex-shrink-0">
                    <Users size={18} className="text-amber-400" />
                  </div>
                  <div>
                    <div className="text-lg font-extrabold text-white leading-tight tabular-nums">
                      {loading ? '—' : athleteCount > 0 ? athleteCount : allCompetitions.length}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {athleteCount > 0 ? 'Atlet Terdaftar' : 'Lomba Aktif'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#18181D]/85 backdrop-blur-md border border-amber-500/25 shadow-lg min-w-[175px]">
                  <div className="w-9 h-9 rounded-lg bg-amber-400/10 border border-amber-400/25 flex items-center justify-center flex-shrink-0">
                    <Radio size={18} className="text-amber-400" />
                  </div>
                  <div>
                    <span className="inline-block px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-extrabold uppercase tracking-wider">
                      Live
                    </span>
                    <div className="text-[11px] text-zinc-400 mt-0.5">Update Real-time</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* --- FILTER & SEARCH STRIP + COMPETITIONS AREA (With Media 1 Background) --- */}
        <div className="relative flex-1 pt-7 pb-16 overflow-hidden">
          <div
            className="absolute inset-0 bg-cover bg-center bg-no-repeat"
            style={{ backgroundImage: "url('/content-bg.jpg')" }}
          >
            <div className="absolute inset-0 bg-[#0D0D11]/60" />
            <div className="absolute inset-0 bg-gradient-to-b from-[#111114]/85 via-transparent to-[#0E0E12]/80" />
          </div>

          <main className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
            {/* Category Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'all', label: `Semua Lomba (${allCompetitions.length})`, icon: LayoutGrid },
                { id: 'boulder', label: `Boulder (${pureBoulderCompetitions.length})`, icon: Mountain },
                { id: 'lead', label: `Lead (${leadCompetitions.length})`, icon: GitBranch },
                { id: 'speed', label: `Speed (${speedCompetitions.length})`, icon: Timer }
              ].map((cat) => {
                const Icon = cat.icon
                const active = activeCategory === cat.id
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-[#DC2626] to-[#B91C1C] border-red-500 text-white shadow-lg shadow-red-600/25'
                        : 'bg-[#18181D] hover:bg-[#1F1F26] border-white/10 text-zinc-300'
                    }`}
                  >
                    <Icon size={14} className={active ? 'text-white' : 'text-zinc-400'} />
                    <span>{cat.label}</span>
                  </button>
                )
              })}
            </div>

            {/* Search & Sort Controls */}
            <div className="flex items-center gap-2.5 w-full lg:w-auto">
              <div className="relative flex-1 lg:w-72">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama lomba..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#18181D] border border-white/10 focus:border-amber-400/60 focus:outline-none text-xs sm:text-sm text-white placeholder-zinc-500 transition-colors"
                />
              </div>
              <button
                type="button"
                onClick={() => setSortByName((s) => !s)}
                title={sortByName ? 'Urutkan: A–Z (Aktif)' : 'Urutkan: Terbaru'}
                aria-label="Ubah urutan lomba"
                className={`p-2.5 rounded-xl border transition-colors cursor-pointer flex-shrink-0 ${
                  sortByName
                    ? 'bg-amber-400 border-amber-400 text-slate-950'
                    : 'bg-[#18181D] hover:bg-[#1F1F26] border-white/10 text-zinc-300'
                }`}
              >
                <SlidersHorizontal size={16} />
              </button>
            </div>
          </div>

          {/* --- COMPETITIONS GRID --- */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {Array.from({ length: 6 }, (_, idx) => (
                <div
                  key={`sel-skel-${idx}`}
                  className="rounded-2xl bg-[#18181D] border border-white/10 p-5 space-y-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 flex-1">
                      <div className="skeleton-shimmer-dark w-11 h-11 rounded-xl flex-shrink-0" />
                      <div className="space-y-2 flex-1">
                        <div className="skeleton-shimmer-dark h-3 w-28" />
                        <div className="skeleton-shimmer-dark h-5 w-4/5" />
                      </div>
                    </div>
                    <div className="skeleton-shimmer-dark h-6 w-16 rounded-full" />
                  </div>
                  <div className="skeleton-shimmer-dark h-8 w-32 rounded-full" />
                </div>
              ))}
            </div>
          ) : filteredCompetitions.length === 0 ? (
            <div className="text-center py-20">
              <div className="bg-[#18181D] rounded-2xl p-10 border border-white/10 max-w-md mx-auto">
                <Trophy className="mx-auto mb-5 text-amber-400/60" size={52} />
                <h3 className="text-xl font-heading font-extrabold text-white mb-2 uppercase tracking-wide">
                  {searchQuery || activeCategory !== 'all'
                    ? 'Lomba Tidak Ditemukan'
                    : 'Belum Ada Lomba Aktif'}
                </h3>
                <p className="text-zinc-400 text-sm mb-5">
                  {searchQuery || activeCategory !== 'all'
                    ? 'Coba ubah kata kunci pencarian atau pilih kategori lain.'
                    : 'Belum ada kompetisi panjat tebing yang sedang berlangsung saat ini.'}
                </p>
                {(searchQuery || activeCategory !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('')
                      setActiveCategory('all')
                    }}
                    className="px-5 py-2 rounded-full bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer hover:bg-amber-300 transition-colors"
                  >
                    Tampilkan Semua Lomba
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {filteredCompetitions.map((comp) => {
                const isSpeed = comp.type === 'speed'
                const isLead = comp.type === 'lead'
                const isQualification = isSpeed && comp.status === 'qualification'
                const isFinals = isSpeed && comp.status === 'finals'

                const categoryLabel = isSpeed
                  ? `SPEED CLIMBING • ${isQualification ? 'QUALIFICATION' : isFinals ? 'FINALS' : 'LIVE'}`
                  : isLead
                  ? 'LEAD COMPETITION'
                  : 'BOULDER COMPETITION'

                const statusLabel = isSpeed
                  ? isQualification
                    ? 'QUALIFICATION'
                    : isFinals
                    ? 'FINALS'
                    : 'ACTIVE'
                  : 'ACTIVE'

                const statusClass = isFinals
                  ? 'bg-red-500/20 border-red-500/40 text-red-300'
                  : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'

                const dotClass = isFinals ? 'bg-red-400' : 'bg-emerald-400'

                return (
                  <div
                    key={`${comp.type}-${comp.id}-${comp.status || 'active'}`}
                    onClick={() =>
                      isSpeed
                        ? handleSpeedClick(comp.id, comp.status)
                        : handleBoulderClick(comp.id)
                    }
                    className="group relative rounded-2xl bg-[#16161B]/85 backdrop-blur-md hover:bg-[#1C1C23]/92 border border-amber-500/20 hover:border-amber-400/55 p-5 overflow-hidden cursor-pointer transition-all duration-300 shadow-lg flex flex-col justify-between min-h-[152px]"
                  >
                    <CardMountainAccent />

                    <div className="relative z-10 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center flex-shrink-0 group-hover:bg-amber-400/25 transition-colors">
                          {isSpeed ? (
                            <Timer size={20} className="text-amber-400" />
                          ) : isLead ? (
                            <GitBranch size={20} className="text-amber-400" />
                          ) : (
                            <Mountain size={20} className="text-amber-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] font-bold tracking-[0.14em] text-zinc-400 uppercase truncate">
                            {categoryLabel}
                          </div>
                          <h3 className="text-base font-heading font-extrabold text-white mt-0.5 leading-snug group-hover:text-amber-300 transition-colors line-clamp-2">
                            {comp.name}
                          </h3>
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-extrabold uppercase tracking-wider flex-shrink-0 ${statusClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${dotClass} animate-pulse`} />
                        <span>{statusLabel}</span>
                      </span>
                    </div>

                    <div className="relative z-10 mt-5">
                      <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-400/35 group-hover:bg-amber-400 group-hover:text-slate-950 text-amber-200 text-xs font-bold transition-all">
                        <span>Lihat Score</span>
                        <ArrowRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          </main>
        </div>
      </div>
    </PublicLayout>
  )
}

export default LiveScoreSelectorPage

