import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Link, useNavigate } from 'react-router-dom'
import {
  ChevronRight,
  Calendar,
  Users,
  Trophy,
  MapPin,
  Mail,
  Phone,
  Instagram,
  Youtube,
  Timer,
  Award,
  ArrowRight
} from 'lucide-react'
import './LandingPage.css'

function SectionEyebrow({ label, showLine = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 mb-2">
      <span className="text-[#EF4444] font-black text-sm leading-none select-none">/</span>
      <span className="text-[11px] font-bold tracking-[0.2em] text-zinc-300 uppercase">
        {label}
      </span>
      {showLine && <span className="hidden sm:inline-block w-12 h-[1.5px] bg-[#EF4444]/80 ml-1" />}
    </div>
  )
}

function MountainBackdrop({ className = '', reversed = false, hero = false }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 220"
      preserveAspectRatio="none"
      className={`landing-mountain ${reversed ? 'landing-mountain--reversed' : ''} ${hero ? 'landing-mountain--hero' : ''} ${className}`}
    >
      <g transform={reversed ? 'translate(1440 0) scale(-1 1)' : undefined}>
        <path className="landing-mountain__distant" d="M0 145 82 127 144 102 178 105 234 68 268 75 315 40 359 64 408 95 447 95 517 133 580 128 647 154 712 139 773 112 814 113 881 78 910 85 955 52 990 71 1035 109 1069 105 1124 132 1192 137 1251 119 1310 126 1376 102 1440 116V220H0Z" />
        <path className="landing-mountain__face" d="M315 40 305 69 328 79 316 96 353 116 399 131 449 135 408 95 359 64ZM955 52 947 83 982 99 975 115 1021 128 1069 138 1124 132 1069 105 1035 109 990 71Z" />
        <path className="landing-mountain__near" d="M0 176 76 173 130 152 185 158 246 134 272 139 338 107 373 126 418 138 455 158 508 169 560 159 619 169 687 151 751 169 819 172 877 153 944 159 1007 127 1038 133 1094 102 1137 127 1161 131 1219 155 1285 157 1354 143 1440 153V220H0Z" />
      </g>
    </svg>
  )
}

function formatNewsDate(article) {
  const raw = article?.date || article?.published_at || article?.created_at
  if (!raw) return 'Terbaru'
  const parsed = new Date(raw)
  if (Number.isNaN(parsed.getTime())) return String(raw)
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(parsed)
}

function LandingPage() {
  const navigate = useNavigate()
  const [athletes, setAthletes] = useState([])
  const [schedules, setSchedules] = useState([])
  const [news, setNews] = useState([])
  const [nextEvent, setNextEvent] = useState(null)
  const [daysUntil, setDaysUntil] = useState(null)
  const [loading, setLoading] = useState(true)

  const parseIndonesianDate = (dateStr) => {
    if (!dateStr) return null

    const monthMap = {
      januari: 0, februari: 1, maret: 2, april: 3, mei: 4, juni: 5,
      juli: 6, agustus: 7, september: 8, oktober: 9, november: 10, desember: 11
    }

    const parts = dateStr.toLowerCase().trim().split(/\s+/)
    if (parts.length >= 3) {
      const day = parseInt(parts[0], 10)
      const monthName = parts[1]
      const year = parseInt(parts[2], 10)

      if (monthMap[monthName] !== undefined && !Number.isNaN(day) && !Number.isNaN(year)) {
        const date = new Date(year, monthMap[monthName], day)
        if (date.getDate() === day && date.getMonth() === monthMap[monthName] && date.getFullYear() === year) {
          return date
        }
      }
    }

    const isoDate = new Date(dateStr)
    if (!Number.isNaN(isoDate.getTime())) {
      return isoDate
    }

    return null
  }

  const calculateDaysUntil = (eventDate) => {
    if (!eventDate) return null

    const today = new Date()
    today.setHours(0, 0, 0, 0)
    eventDate.setHours(0, 0, 0, 0)

    const diffTime = eventDate - today
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

    return diffDays >= 0 ? diffDays : null
  }

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [athletesRes, schedulesRes, newsRes] = await Promise.all([
          fetch('/api/athletes'),
          fetch('/api/schedules'),
          fetch('/api/news')
        ])
        const athletesData = athletesRes.ok ? await athletesRes.json() : []
        const schedulesData = schedulesRes.ok ? await schedulesRes.json() : []
        const newsData = newsRes.ok ? await newsRes.json() : []

        const safeAthletes = Array.isArray(athletesData) ? athletesData : []
        const safeSchedules = Array.isArray(schedulesData) ? schedulesData : []
        const safeNews = Array.isArray(newsData) ? newsData : []

        setAthletes(safeAthletes.slice(0, 3))
        setSchedules(safeSchedules.slice(0, 3))
        setNews(safeNews.slice(0, 3))

        const upcomingEvents = safeSchedules.filter((e) => e.status === 'upcoming')
        if (upcomingEvents.length > 0) {
          const sortedEvents = [...upcomingEvents].sort((a, b) => {
            const dateA = parseIndonesianDate(a.date)
            const dateB = parseIndonesianDate(b.date)
            if (!dateA) return 1
            if (!dateB) return -1
            return dateA - dateB
          })

          const nearestEvent = sortedEvents[0]
          const eventDate = parseIndonesianDate(nearestEvent.date)
          const days = calculateDaysUntil(eventDate)

          setNextEvent(nearestEvent)
          setDaysUntil(days)
        }
      } catch (error) {
        console.error('Error fetching data:', error)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  return (
    <div className="bg-[#111114] min-h-screen text-[#F5F5F5] font-body selection:bg-[#DC2626] selection:text-white overflow-x-hidden">
      {/* --- HERO SECTION --- */}
      <section id="home" className="relative min-h-[620px] lg:min-h-[86vh] flex items-center overflow-hidden pt-20 pb-16 sm:pb-24">
        {/* Background Photo + Editorial Vignette */}
        <div
          className="absolute inset-0 bg-cover bg-right sm:bg-center"
          style={{ backgroundImage: "url('/hero-landing.jpg')" }}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-[#0F0F13]/95 via-[#0F0F13]/65 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#141417] via-transparent to-[#0E0E12]/55" />
        </div>

        {/* Subtle Mountain Ridge Transition at bottom of Hero */}
        <MountainBackdrop hero className="bottom-0 h-24 sm:h-32 z-10" />

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            {/* Hero Copy */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7 }}
              className="lg:col-span-8 text-center lg:text-left"
            >
              <div className="flex justify-center lg:justify-start">
                <SectionEyebrow label="Federasi Panjat Tebing Indonesia" showLine />
              </div>

              <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-[64px] font-heading font-black italic leading-[1.03] tracking-tight mb-5">
                <span className="block text-white">Raih Puncak</span>
                <span className="block text-[#FBBF24]">Tanpa Batas</span>
              </h1>

              <p className="text-zinc-300/90 text-sm sm:text-base max-w-xl mx-auto lg:mx-0 mb-8 leading-relaxed">
                Wadah resmi pengembangan atlet panjat tebing di Kabupaten Karanganyar.
                Membentuk karakter tangguh, disiplin, dan berprestasi di tingkat daerah,
                nasional, hingga internasional.
              </p>

              <div className="flex flex-col sm:flex-row gap-3.5 justify-center lg:justify-start">
                <Link
                  to="/jadwal"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-gradient-to-r from-[#DC2626] to-[#B91C1C] hover:brightness-110 text-white font-bold rounded-lg shadow-lg shadow-red-600/30 transition-all group text-sm"
                >
                  <span>Lihat Jadwal Lomba</span>
                  <ChevronRight size={17} className="group-hover:translate-x-1 transition-transform" />
                </Link>
                <Link
                  to="/atlet"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#16161B]/80 hover:bg-[#1F1F26] border border-amber-400/45 hover:border-amber-400 text-white font-bold rounded-lg backdrop-blur-sm transition-all text-sm"
                >
                  <Users size={16} className="text-amber-400" />
                  <span>Profil Atlet</span>
                </Link>
              </div>
            </motion.div>

            {/* Floating Next Event Card */}
            {nextEvent && daysUntil !== null && (
              <motion.div
                initial={{ opacity: 0, x: 32 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3, duration: 0.7 }}
                className="lg:col-span-4 flex justify-center lg:justify-end"
              >
                <Link
                  to="/jadwal"
                  className="group w-full max-w-[300px] bg-[#141418]/85 hover:bg-[#18181E]/95 backdrop-blur-xl border border-red-500/30 hover:border-red-500/50 rounded-2xl p-5 shadow-2xl transition-all"
                >
                  <div className="flex items-start gap-3.5 pb-4 border-b border-white/10">
                    <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center flex-shrink-0 shadow-md shadow-amber-500/20">
                      <Calendar size={19} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold tracking-[0.16em] text-zinc-400 uppercase">
                        Event Selanjutnya
                      </p>
                      <p className="font-heading font-extrabold text-sm text-white uppercase leading-snug line-clamp-2 mt-0.5">
                        {nextEvent.title}
                      </p>
                      {nextEvent.location && (
                        <p className="text-xs text-zinc-400 mt-1 truncate">{nextEvent.location}</p>
                      )}
                    </div>
                  </div>
                  <div className="pt-3.5 flex items-center justify-between">
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-3xl font-black text-[#EF4444] tabular-nums">{daysUntil}</span>
                      <span className="text-xs font-medium text-zinc-300">
                        {daysUntil === 0 ? 'Hari ini' : 'Hari lagi'}
                      </span>
                    </div>
                    <span className="w-7 h-7 rounded-full bg-white/10 group-hover:bg-amber-400 group-hover:text-slate-950 flex items-center justify-center text-zinc-200 transition-colors">
                      <ChevronRight size={15} />
                    </span>
                  </div>
                </Link>
              </motion.div>
            )}
          </div>
        </div>
      </section>

      {/* --- TENTANG SECTION --- */}
      <section id="about" className="relative py-14 sm:py-18 bg-[#141417] border-t border-white/5 overflow-hidden">
        <MountainBackdrop className="bottom-0 h-28 sm:h-36" />

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
          >
            {/* Crest + About Text */}
            <div className="lg:col-span-7 flex flex-col sm:flex-row items-center sm:items-start gap-6 sm:gap-8">
              <div className="flex flex-col items-center flex-shrink-0">
                <div className="w-28 h-28 rounded-full p-1 bg-gradient-to-br from-amber-400 via-red-500 to-amber-500 shadow-[0_0_32px_rgba(245,158,11,0.22)]">
                  <div className="w-full h-full rounded-full bg-white p-2.5 flex items-center justify-center overflow-hidden">
                    <img
                      src="/logo.jpeg"
                      alt="FPTI Karanganyar"
                      className="w-full h-full object-contain"
                    />
                  </div>
                </div>
                <span className="mt-2.5 text-[10px] font-bold tracking-[0.2em] text-zinc-400 uppercase">
                  Karanganyar
                </span>
              </div>

              <div className="sm:border-l sm:border-white/10 sm:pl-7 text-center sm:text-left">
                <SectionEyebrow label="Tentang Kami" />
                <h2 className="text-2xl sm:text-3xl font-heading font-extrabold text-white mb-3">
                  FPTI Karanganyar
                </h2>
                <p className="text-zinc-300/90 text-sm leading-relaxed">
                  FPTI Karanganyar adalah komunitas panjat tebing yang berdedikasi untuk
                  mengembangkan olahraga panjat tebing di wilayah Karanganyar dan sekitarnya.
                  Kami menyediakan fasilitas, pelatihan, dan sistem timer profesional untuk
                  mendukung kegiatan kompetisi dan latihan panjat tebing.
                </p>
              </div>
            </div>

            {/* 3 Stat Cards */}
            <div className="lg:col-span-5 grid grid-cols-3 gap-3 sm:gap-4">
              <div className="rounded-2xl bg-[#19191E] border border-red-500/30 p-4 sm:p-5 text-center shadow-lg">
                <Users size={22} className="mx-auto mb-2.5 text-[#EF4444]" />
                <div className="text-2xl sm:text-3xl font-black text-white tabular-nums">50+</div>
                <div className="text-[11px] sm:text-xs text-zinc-400 mt-1">Atlet Aktif</div>
              </div>
              <div className="rounded-2xl bg-[#19191E] border border-amber-400/35 p-4 sm:p-5 text-center shadow-lg">
                <Trophy size={22} className="mx-auto mb-2.5 text-amber-400" />
                <div className="text-2xl sm:text-3xl font-black text-white tabular-nums">20+</div>
                <div className="text-[11px] sm:text-xs text-zinc-400 mt-1">Kejuaraan</div>
              </div>
              <div className="rounded-2xl bg-[#19191E] border border-red-500/30 p-4 sm:p-5 text-center shadow-lg">
                <Calendar size={22} className="mx-auto mb-2.5 text-[#EF4444]" />
                <div className="text-2xl sm:text-3xl font-black text-white tabular-nums">10+</div>
                <div className="text-[11px] sm:text-xs text-zinc-400 mt-1 leading-tight">Tahun Pengalaman</div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* --- ATLET SECTION --- */}
      <section id="athletes" className="relative py-14 sm:py-18 bg-[#111114] border-t border-white/5 overflow-hidden">
        <MountainBackdrop reversed className="top-0 h-24 sm:h-32" />

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-8">
            <div>
              <SectionEyebrow label="Squad Kami" />
              <h2 className="text-2xl sm:text-3xl font-heading font-extrabold text-white">
                Atlet Berprestasi
              </h2>
            </div>
            <Link
              to="/atlet"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-amber-400 hover:text-amber-300 transition-colors"
            >
              <span>Lihat Semua Atlet</span>
              <ArrowRight size={15} />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {loading ? (
              Array.from({ length: 3 }, (_, idx) => (
                <div
                  key={`ath-skel-${idx}`}
                  className="h-[340px] rounded-2xl border border-white/10 bg-[#19191E] p-5 flex flex-col justify-end gap-3"
                >
                  <div className="skeleton-shimmer-dark h-6 w-28 rounded-md" />
                  <div className="skeleton-shimmer-dark h-7 w-3/4 rounded-md" />
                </div>
              ))
            ) : athletes.length === 0 ? (
              <div className="col-span-full text-center text-zinc-400 py-10 rounded-2xl border border-white/10 bg-[#19191E]">
                Belum ada data atlet
              </div>
            ) : (
              athletes.map((athlete, index) => (
                <motion.div
                  key={athlete.id}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.08, duration: 0.5 }}
                  onClick={() => navigate('/atlet')}
                  className="group relative h-[340px] rounded-2xl border border-white/10 hover:border-amber-400/40 bg-[#19191E] overflow-hidden cursor-pointer shadow-xl transition-colors"
                >
                  <img
                    src={
                      athlete.image && athlete.image.startsWith('http')
                        ? athlete.image
                        : athlete.image
                        ? athlete.image
                        : `data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="800" height="600"%3E%3Crect fill="%2319191E" width="800" height="600"/%3E%3Ctext fill="%23F5F5F5" font-family="Arial" font-size="24" x="50%25" y="50%25" text-anchor="middle" dominant-baseline="middle"%3E${encodeURIComponent(athlete.name)}%3C/text%3E%3C/svg%3E`
                    }
                    alt={athlete.name}
                    className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                    onError={(e) => {
                      e.target.src = `data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="800" height="600"%3E%3Crect fill="%2319191E" width="800" height="600"/%3E%3Ctext fill="%23F5F5F5" font-family="Arial" font-size="20" x="50%25" y="50%25" text-anchor="middle" dominant-baseline="middle"%3E${encodeURIComponent(athlete.name)}%3C/text%3E%3C/svg%3E`
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0D0D10] via-[#0D0D10]/45 to-transparent" />

                  <div className="absolute bottom-0 left-0 right-0 p-5">
                    <span className="inline-flex items-center gap-1.5 bg-[#FBBF24] text-slate-950 text-[11px] font-extrabold px-2.5 py-1 rounded-md shadow-sm">
                      <Award size={12} />
                      <span>{athlete.category || 'Atlet FPTI'}</span>
                    </span>
                    <h3 className="text-xl font-heading font-extrabold text-white mt-2.5 leading-snug">
                      {athlete.name}
                    </h3>
                    <div className="w-8 h-0.5 bg-[#EF4444] mt-2 transition-all duration-300 group-hover:w-14" />
                    {athlete.achievement && (
                      <p className="text-zinc-300 text-xs mt-2 line-clamp-1 opacity-0 max-h-0 group-hover:opacity-100 group-hover:max-h-10 transition-all duration-300">
                        {athlete.achievement}
                      </p>
                    )}
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* --- JADWAL SECTION --- */}
      <section id="schedule" className="relative py-14 sm:py-18 bg-[#16161A] border-t border-white/5 overflow-hidden">
        <MountainBackdrop reversed className="bottom-0 h-24 sm:h-28" />

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4">
              <SectionEyebrow label="Kalender" />
              <h2 className="text-2xl sm:text-3xl font-heading font-extrabold text-white mb-3">
                Jadwal Lomba
              </h2>
              <p className="text-zinc-400 text-sm leading-relaxed">
                Ikuti berbagai agenda kompetisi panjat tebing tingkat daerah hingga regional
                yang diselenggarakan oleh FPTI Karanganyar.
              </p>
            </div>

            <div className="lg:col-span-8 space-y-4">
              {loading ? (
                <div className="rounded-2xl border border-white/10 bg-[#1B1B21] p-6 space-y-3">
                  <div className="skeleton-shimmer-dark h-4 w-40" />
                  <div className="skeleton-shimmer-dark h-6 w-2/3" />
                  <div className="skeleton-shimmer-dark h-4 w-32" />
                </div>
              ) : schedules.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-[#1B1B21] p-8 text-center text-zinc-400">
                  Belum ada data jadwal
                </div>
              ) : (
                schedules.map((event, index) => (
                  <motion.div
                    key={event.id || index}
                    initial={{ opacity: 0, x: -20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: index * 0.08, duration: 0.5 }}
                    className={`flex gap-4 sm:gap-5 ${event.status === 'past' ? 'opacity-55' : ''}`}
                  >
                    <div className="flex flex-col items-center pt-5">
                      <span
                        className={`w-3 h-3 rounded-full flex-shrink-0 ${
                          event.status === 'upcoming'
                            ? 'bg-amber-400 shadow-[0_0_14px_rgba(251,191,36,0.8)]'
                            : 'bg-zinc-600'
                        }`}
                      />
                      {index < schedules.length - 1 && (
                        <span className="w-px flex-1 bg-white/10 mt-2" />
                      )}
                    </div>

                    <div className="flex-1 relative rounded-2xl bg-[#1B1B21] border border-amber-500/30 p-5 overflow-hidden shadow-lg">
                      {/* Decorative red peak silhouette on right edge */}
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 220 120"
                        className="pointer-events-none absolute right-0 bottom-0 h-full w-48 text-[#DC2626]/20"
                        preserveAspectRatio="none"
                      >
                        <path
                          fill="currentColor"
                          d="M20 120 L75 55 L110 80 L165 18 L220 65 L220 120 Z"
                        />
                      </svg>

                      <div className="relative z-10">
                        <div className="inline-flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-wider">
                          <Calendar size={13} />
                          <span>{event.date}</span>
                        </div>
                        <h3 className="text-lg sm:text-xl font-heading font-extrabold text-white uppercase mt-1.5">
                          {event.title}
                        </h3>
                        {event.location && (
                          <div className="inline-flex items-center gap-1.5 text-zinc-400 text-xs mt-1.5">
                            <MapPin size={13} className="text-zinc-500" />
                            <span>{event.location}</span>
                          </div>
                        )}
                        <div className="mt-3">
                          {event.status === 'upcoming' ? (
                            <span className="inline-block px-3 py-1 rounded-full bg-red-500/20 border border-red-500/40 text-red-300 text-[11px] font-bold">
                              Akan Datang
                            </span>
                          ) : (
                            <span className="inline-block px-3 py-1 rounded-full bg-zinc-700/40 border border-white/10 text-zinc-400 text-[11px] font-bold">
                              Selesai
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {/* --- BERITA SECTION --- */}
      <section id="news" className="relative py-14 sm:py-18 bg-[#111114] border-t border-white/5 overflow-hidden">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-8">
            <div>
              <SectionEyebrow label="Update" />
              <h2 className="text-2xl sm:text-3xl font-heading font-extrabold text-white">
                Berita & Artikel
              </h2>
              <p className="text-zinc-400 text-sm mt-1">
                Kabar terbaru seputar kegiatan, prestasi atlet, kompetisi, dan perkembangan FPTI Karanganyar.
              </p>
            </div>
            <Link
              to="/berita"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-amber-400 hover:text-amber-300 transition-colors flex-shrink-0"
            >
              <span>Lihat Semua Berita</span>
              <ArrowRight size={15} />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {loading ? (
              Array.from({ length: 3 }, (_, idx) => (
                <div key={`news-skel-${idx}`} className="rounded-2xl bg-[#19191E] border border-white/10 overflow-hidden">
                  <div className="skeleton-shimmer-dark h-44 w-full rounded-none" />
                  <div className="p-5 space-y-2.5">
                    <div className="skeleton-shimmer-dark h-5 w-4/5" />
                    <div className="skeleton-shimmer-dark h-4 w-32" />
                  </div>
                </div>
              ))
            ) : news.length === 0 ? (
              <div className="col-span-full text-center text-zinc-400 py-10 rounded-2xl border border-white/10 bg-[#19191E]">
                Belum ada data berita
              </div>
            ) : (
              news.map((article, index) => (
                <motion.article
                  key={article.id}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.08, duration: 0.5 }}
                  onClick={() => navigate(`/berita/${article.id}`)}
                  className="bg-[#19191E] border border-white/10 hover:border-amber-400/35 rounded-2xl overflow-hidden transition-all duration-300 cursor-pointer group flex flex-col shadow-lg"
                >
                  <div className="relative h-44 overflow-hidden">
                    <img
                      src={
                        article.image && article.image.startsWith('http')
                          ? article.image
                          : article.image
                          ? article.image
                          : `data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="800" height="600"%3E%3Crect fill="%2319191E" width="800" height="600"/%3E%3Ctext fill="%23F5F5F5" font-family="Arial" font-size="22" x="50%25" y="50%25" text-anchor="middle" dominant-baseline="middle"%3E${encodeURIComponent(article.category || 'Berita')}%3C/text%3E%3C/svg%3E`
                      }
                      alt={article.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                      onError={(e) => {
                        e.target.src = `data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="800" height="600"%3E%3Crect fill="%2319191E" width="800" height="600"/%3E%3Ctext fill="%23F5F5F5" font-family="Arial" font-size="20" x="50%25" y="50%25" text-anchor="middle" dominant-baseline="middle"%3E${encodeURIComponent(article.category || 'News')}%3C/text%3E%3C/svg%3E`
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#19191E] via-transparent to-transparent" />
                    <span
                      className={`absolute bottom-3 left-4 inline-block px-2.5 py-0.5 rounded text-[11px] font-bold shadow ${
                        article.color === 'goldenrod'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-[#DC2626] text-white'
                      }`}
                    >
                      {article.category || 'Kegiatan'}
                    </span>
                  </div>
                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
                    <h3 className="text-sm sm:text-base font-heading font-bold text-white leading-snug line-clamp-2 group-hover:text-amber-300 transition-colors">
                      {article.title}
                    </h3>
                    <div className="mt-3 pt-2.5 border-t border-white/5 flex items-center gap-1.5 text-xs text-zinc-400">
                      <Calendar size={12} className="text-zinc-500" />
                      <span>{formatNewsDate(article)}</span>
                    </div>
                  </div>
                </motion.article>
              ))
            )}
          </div>
        </div>
      </section>

      {/* --- KONTAK SECTION --- */}
      <section id="contact" className="relative py-14 sm:py-18 bg-[#151519] border-t border-white/5 overflow-hidden">
        <MountainBackdrop className="bottom-0 h-24" />

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-4">
              <SectionEyebrow label="Hubungi Kami" />
              <h2 className="text-2xl sm:text-3xl font-heading font-extrabold text-white mb-3">
                Kontak
              </h2>
              <p className="text-zinc-400 text-sm leading-relaxed">
                Punya pertanyaan, kerja sama, atau ingin bergabung bersama kami? Silakan hubungi
                FPTI Karanganyar melalui kontak berikut.
              </p>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-[#1B1B21] border border-amber-500/25 p-5 shadow-lg">
                <div className="w-10 h-10 rounded-xl bg-amber-400/10 border border-amber-400/25 flex items-center justify-center mb-3.5">
                  <MapPin size={18} className="text-amber-400" />
                </div>
                <h3 className="font-heading font-bold text-sm text-white mb-1">Alamat</h3>
                <p className="text-zinc-400 text-xs leading-relaxed">Karanganyar,<br />Jawa Tengah</p>
              </div>

              <div className="rounded-2xl bg-[#1B1B21] border border-amber-500/25 p-5 shadow-lg">
                <div className="w-10 h-10 rounded-xl bg-amber-400/10 border border-amber-400/25 flex items-center justify-center mb-3.5">
                  <Mail size={18} className="text-amber-400" />
                </div>
                <h3 className="font-heading font-bold text-sm text-white mb-1">Email</h3>
                <p className="text-zinc-400 text-xs break-all">info@fptikaranganyar.my.id</p>
              </div>

              <div className="rounded-2xl bg-[#1B1B21] border border-amber-500/25 p-5 shadow-lg">
                <div className="w-10 h-10 rounded-xl bg-amber-400/10 border border-amber-400/25 flex items-center justify-center mb-3.5">
                  <Phone size={18} className="text-amber-400" />
                </div>
                <h3 className="font-heading font-bold text-sm text-white mb-1">Telepon</h3>
                <p className="text-zinc-400 text-xs">+62 8XX XXXX XXXX</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* --- FOOTER --- */}
      <footer className="bg-[#0B0B0E] border-t border-white/10 pt-8 pb-6 text-zinc-400">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pb-6 border-b border-white/5">
            <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5 text-center sm:text-left">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-white p-1 ring-1 ring-amber-400/40 flex items-center justify-center overflow-hidden">
                  <img
                    src="/logo.jpeg"
                    alt="FPTI Karanganyar"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="leading-tight">
                  <div className="font-heading font-extrabold text-sm text-white">FPTI</div>
                  <div className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">Karanganyar</div>
                </div>
              </div>
              <div className="hidden sm:block h-8 w-px bg-white/10" />
              <div className="text-xs text-zinc-400 leading-relaxed">
                <div>Federasi Panjat Tebing Indonesia</div>
                <div>Kabupaten Karanganyar.</div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <a
                href="#contact"
                aria-label="Instagram FPTI Karanganyar"
                className="w-9 h-9 rounded-lg bg-[#16161B] border border-white/10 hover:border-amber-400/50 hover:text-amber-400 flex items-center justify-center transition-colors"
              >
                <Instagram size={16} />
              </a>
              <a
                href="#news"
                aria-label="YouTube FPTI Karanganyar"
                className="w-9 h-9 rounded-lg bg-[#16161B] border border-white/10 hover:border-amber-400/50 hover:text-amber-400 flex items-center justify-center transition-colors"
              >
                <Youtube size={16} />
              </a>
              <a
                href="/timersistem"
                aria-label="Timer Sistem FPTI Karanganyar"
                title="Timer Sistem"
                className="w-9 h-9 rounded-lg bg-[#16161B] border border-white/10 hover:border-amber-400/50 hover:text-amber-400 flex items-center justify-center transition-colors"
              >
                <Timer size={16} />
              </a>
            </div>
          </div>

          <div className="pt-5 text-center text-xs text-zinc-500">
            &copy; {new Date().getFullYear()} FPTI Karanganyar. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  )
}

export default LandingPage
