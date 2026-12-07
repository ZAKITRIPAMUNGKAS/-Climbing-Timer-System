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
  ArrowRight,
  Image as ImageIcon,
  Info,
  Copy,
  Check,
  ExternalLink,
  Send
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
  const [copiedEmail, setCopiedEmail] = useState(false)

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText('info@fptikaranganyar.my.id')
      setCopiedEmail(true)
      setTimeout(() => setCopiedEmail(false), 2000)
    } catch {
      // ignore clipboard restrictions
    }
  }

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

  const featuredEvent = nextEvent || schedules[0] || {
    title: 'Sirkuit Panjat Tebing Solo Raya 2026',
    location: 'Venue Boulder FPTI Karanganyar',
    date: '11 – 13 Des 2026',
    category: 'Multiple Kategori'
  }

  return (
    <div className="bg-[#0B0C10] min-h-screen text-[#F5F5F5] font-body selection:bg-[#DC2626] selection:text-white overflow-x-hidden">
      {/* --- HERO SECTION --- */}
      <section id="home" className="relative overflow-hidden pt-20 pb-6 sm:pt-24 sm:pb-10 lg:pt-28 lg:pb-12">
        {/* Mobile Hero Backdrop (Carabiner & Rope Macro matching mockup) */}
        <div
          className="lg:hidden absolute inset-0 bg-cover bg-right-top"
          style={{ backgroundImage: "url('/hero-carabiner.jpg')" }}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B0C10] via-[#0B0C10]/50 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C10] via-transparent to-[#0B0C10]/55" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-[44%] h-40 w-44 bg-gradient-to-tl from-[#DC2626]/75 via-[#DC2626]/20 to-transparent"
            style={{ clipPath: 'polygon(100% 0, 100% 100%, 0 100%)' }}
          />
        </div>

        {/* Desktop Hero Backdrop (FPTI Athlete Climbing Wall) */}
        <div
          className="hidden lg:block absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url('/hero-landing.jpg')" }}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B0C10]/95 via-[#0B0C10]/65 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C10] via-transparent to-[#0B0C10]/55" />
        </div>

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-center">
            {/* Hero Copy (Left-aligned on all screens) */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              className="lg:col-span-7 text-left"
            >
              <SectionEyebrow label="Federasi Panjat Tebing Indonesia" />

              <h1 className="text-[38px] sm:text-5xl md:text-6xl lg:text-[62px] font-heading font-black italic leading-[1.03] tracking-tight mb-4">
                <span className="block text-white">Raih Puncak,</span>
                <span className="block text-[#FBBF24]">Tanpa Batas</span>
              </h1>

              <p className="text-zinc-300/95 text-[14px] sm:text-base max-w-xl mb-6 leading-relaxed">
                Wadah resmi pengembangan atlet <strong className="text-white font-semibold">panjat tebing</strong> di Kabupaten Karanganyar. Membentuk karakter <strong className="text-white font-semibold">tangguh, disiplin</strong>, dan <strong className="text-white font-semibold">berprestasi.</strong>
              </p>

              <div className="flex flex-col sm:flex-row gap-3">
                <Link
                  to="/jadwal"
                  className="inline-flex items-center justify-between sm:justify-center gap-3 px-5 py-3.5 bg-gradient-to-r from-[#E11D2D] to-[#DC2626] hover:brightness-110 text-white font-bold rounded-xl shadow-[0_10px_28px_rgba(220,38,38,0.34)] transition-all group text-sm"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Calendar size={18} className="text-white/95" />
                    <span>Lihat Jadwal Lomba</span>
                  </span>
                  <ArrowRight size={17} className="group-hover:translate-x-1 transition-transform" />
                </Link>
                <Link
                  to="/atlet"
                  className="inline-flex items-center justify-start sm:justify-center gap-2.5 px-5 py-3.5 bg-[#15161B]/90 hover:bg-[#1E2028] border border-white/15 hover:border-amber-400/50 text-white font-bold rounded-xl backdrop-blur-md transition-all text-sm"
                >
                  <Users size={18} className="text-zinc-200" />
                  <span>Profil Atlet</span>
                </Link>
              </div>
            </motion.div>

            {/* Featured Next Event Card */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12, duration: 0.55 }}
              className="lg:col-span-5"
            >
              <Link
                to="/jadwal"
                className="group relative block w-full overflow-hidden rounded-2xl border border-red-500/45 hover:border-red-400/75 bg-gradient-to-br from-[#191216]/95 via-[#1B1014]/92 to-[#341016]/95 backdrop-blur-md p-4 sm:p-5 shadow-[0_14px_38px_rgba(220,38,38,0.16)] transition-all"
              >
                {/* Crimson mountain silhouette */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 240 120"
                  className="pointer-events-none absolute right-0 bottom-0 h-28 w-48 text-[#DC2626]/25"
                  preserveAspectRatio="none"
                >
                  <path fill="currentColor" d="M10 120 L70 55 L110 85 L165 20 L240 78 L240 120 Z" />
                </svg>

                <div className="relative z-10 flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-[#FBBF24] text-[#111114] flex items-center justify-center flex-shrink-0 shadow-[0_6px_18px_rgba(251,191,36,0.28)]">
                    <Calendar size={22} strokeWidth={2.2} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-bold tracking-[0.16em] text-zinc-400 uppercase">
                        Event Selanjutnya
                      </p>
                      {daysUntil !== null && (
                        <span className="px-2 py-0.5 rounded-full bg-red-500/20 border border-red-500/40 text-[10px] font-bold text-red-300 tabular-nums">
                          {daysUntil === 0 ? 'Hari ini' : `${daysUntil} hari lagi`}
                        </span>
                      )}
                    </div>
                    <h2 className="font-heading font-extrabold text-lg sm:text-xl text-white leading-snug mt-0.5 line-clamp-2">
                      {featuredEvent.title}
                    </h2>
                    {featuredEvent.location && (
                      <p className="flex items-center gap-1.5 text-xs sm:text-sm text-zinc-300 mt-1 truncate">
                        <MapPin size={14} className="text-zinc-400 flex-shrink-0" />
                        <span className="truncate">{featuredEvent.location}</span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="relative z-10 mt-4 pt-3.5 border-t border-white/10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 text-xs sm:text-sm text-zinc-200 font-medium min-w-0">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Calendar size={15} className="text-[#EF4444] flex-shrink-0" />
                      <span className="truncate">{featuredEvent.date || 'Segera Hadir'}</span>
                    </span>
                    <span className="h-4 w-px bg-white/15 flex-shrink-0" />
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Users size={15} className="text-[#EF4444] flex-shrink-0" />
                      <span className="truncate">{featuredEvent.category || 'Multiple Kategori'}</span>
                    </span>
                  </div>
                  <span className="w-8 h-8 rounded-full bg-white/10 group-hover:bg-[#DC2626] flex items-center justify-center text-white flex-shrink-0 transition-colors">
                    <ArrowRight size={15} />
                  </span>
                </div>
              </Link>
            </motion.div>
          </div>

          {/* 4 Quick-Action Navigation Tiles */}
          <div className="mt-5 grid grid-cols-4 gap-2.5 sm:gap-4">
            <Link
              to="/jadwal"
              className="group flex flex-col items-center justify-center gap-2 py-3.5 px-2 rounded-2xl bg-gradient-to-b from-[#2B1216] to-[#191013] border border-red-500/50 hover:border-red-400 text-white shadow-[0_8px_22px_rgba(220,38,38,0.16)] transition-all"
            >
              <Trophy size={22} className="text-white group-hover:scale-110 transition-transform" />
              <span className="text-[11px] sm:text-sm font-semibold leading-tight text-center">
                Jadwal Lomba
              </span>
            </Link>

            <Link
              to="/atlet"
              className="group flex flex-col items-center justify-center gap-2 py-3.5 px-2 rounded-2xl bg-[#15161B] hover:bg-[#1B1D24] border border-white/10 hover:border-white/25 text-white transition-all"
            >
              <Users size={22} className="text-zinc-100 group-hover:scale-110 transition-transform" />
              <span className="text-[11px] sm:text-sm font-semibold leading-tight text-center">
                Atlet
              </span>
            </Link>

            <Link
              to="/berita"
              className="group flex flex-col items-center justify-center gap-2 py-3.5 px-2 rounded-2xl bg-[#15161B] hover:bg-[#1B1D24] border border-white/10 hover:border-white/25 text-white transition-all"
            >
              <ImageIcon size={22} className="text-zinc-100 group-hover:scale-110 transition-transform" />
              <span className="text-[11px] sm:text-sm font-semibold leading-tight text-center">
                Berita
              </span>
            </Link>

            <Link
              to="/tentang"
              className="group flex flex-col items-center justify-center gap-2 py-3.5 px-2 rounded-2xl bg-[#15161B] hover:bg-[#1B1D24] border border-white/10 hover:border-white/25 text-white transition-all"
            >
              <Info size={22} className="text-zinc-100 group-hover:scale-110 transition-transform" />
              <span className="text-[11px] sm:text-sm font-semibold leading-tight text-center">
                Tentang
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* --- TENTANG SECTION (Atmospheric Mountain Card) --- */}
      <section id="about" className="relative pt-2 pb-12 sm:py-12 bg-[#0B0C10]">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#13151B] p-5 sm:p-8 shadow-2xl"
          >
            {/* Mountain Backdrop on Right */}
            <div
              className="absolute inset-0 bg-cover bg-right opacity-85"
              style={{ backgroundImage: "url('/about-mountain.jpg')" }}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-[#12141A] via-[#12141A]/88 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#12141A]/85 via-transparent to-transparent" />
            </div>

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
              <div className="lg:col-span-7 text-left">
                <SectionEyebrow label="Tentang Kami" />
                <h2 className="text-2xl sm:text-3xl font-heading font-extrabold text-white mb-2.5">
                  FPTI Karanganyar
                </h2>
                <p className="text-zinc-300/95 text-sm leading-relaxed max-w-xl">
                  Organisasi cabang Federasi Panjat Tebing Indonesia yang berfokus pada pembinaan,
                  pelatihan, dan pengembangan olahraga panjat tebing di Kabupaten Karanganyar
                  dengan sistem kompetisi dan timer profesional.
                </p>
                <Link
                  to="/tentang"
                  className="inline-flex items-center gap-1.5 mt-4 text-xs sm:text-sm font-semibold text-amber-400 hover:text-amber-300 transition-colors"
                >
                  <span>Pelajari Selengkapnya</span>
                  <ArrowRight size={15} />
                </Link>
              </div>

              {/* 3 Stat Cards */}
              <div className="lg:col-span-5 grid grid-cols-3 gap-2.5 sm:gap-3.5">
                <div className="rounded-xl bg-[#0F1116]/85 backdrop-blur-md border border-red-500/30 p-3.5 sm:p-4 text-center">
                  <Users size={20} className="mx-auto mb-1.5 text-[#EF4444]" />
                  <div className="text-xl sm:text-2xl font-black text-white tabular-nums">50+</div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">Atlet Aktif</div>
                </div>
                <div className="rounded-xl bg-[#0F1116]/85 backdrop-blur-md border border-amber-400/35 p-3.5 sm:p-4 text-center">
                  <Trophy size={20} className="mx-auto mb-1.5 text-amber-400" />
                  <div className="text-xl sm:text-2xl font-black text-white tabular-nums">20+</div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">Kejuaraan</div>
                </div>
                <div className="rounded-xl bg-[#0F1116]/85 backdrop-blur-md border border-red-500/30 p-3.5 sm:p-4 text-center">
                  <Calendar size={20} className="mx-auto mb-1.5 text-[#EF4444]" />
                  <div className="text-xl sm:text-2xl font-black text-white tabular-nums">10+</div>
                  <div className="text-[11px] text-zinc-400 mt-0.5 leading-tight">Tahun Pengalaman</div>
                </div>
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
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-25"
          style={{ backgroundImage: "url('/simwall.jpg')" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#16161A] via-[#16161A]/75 to-[#16161A]"
        />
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

                    <div className="flex-1 relative rounded-2xl bg-[#1B1B21] border border-amber-500/30 p-5 overflow-hidden shadow-lg group">
                      {/* Climbing photo background inside card */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-40 group-hover:scale-105 transition-transform duration-500"
                        style={{
                          backgroundImage: `url('${['/hero-landing.jpg', '/hero-livescore.jpg', '/hero-carabiner.jpg'][index % 3]}')`
                        }}
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#16161C] via-[#16161C]/90 to-[#16161C]/45"
                      />
                      {/* Subtle red peak accent on right edge */}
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
      <section id="contact" className="relative py-12 sm:py-16 bg-[#0B0C10] border-t border-white/5 overflow-hidden">
        <MountainBackdrop className="bottom-0 h-24 opacity-70" />

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
            {/* Left: Heading & Featured Direct Action Card */}
            <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-red-500/40 bg-gradient-to-br from-[#191216] via-[#171115] to-[#2C1014] p-5 sm:p-7 shadow-[0_14px_38px_rgba(220,38,38,0.12)] relative overflow-hidden">
              <svg
                aria-hidden="true"
                viewBox="0 0 240 120"
                className="pointer-events-none absolute right-0 bottom-0 h-28 w-48 text-[#DC2626]/20"
                preserveAspectRatio="none"
              >
                <path fill="currentColor" d="M10 120 L70 55 L110 85 L165 20 L240 78 L240 120 Z" />
              </svg>

              <div className="relative z-10">
                <SectionEyebrow label="Hubungi Kami" showLine />
                <h2 className="text-2xl sm:text-3xl font-heading font-extrabold text-white mb-2.5">
                  Kontak &amp; Sekretariat
                </h2>
                <p className="text-zinc-300/90 text-sm leading-relaxed">
                  Punya pertanyaan seputar pembinaan atlet, agenda kejuaraan, atau kerja sama?
                  Hubungi pengurus resmi FPTI Karanganyar.
                </p>
              </div>

              <div className="relative z-10 mt-6 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-300">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Respon Sekretariat Aktif</span>
                </span>
                <Link
                  to="/kontak"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#E11D2D] to-[#DC2626] hover:brightness-110 text-white text-xs sm:text-sm font-bold shadow-lg shadow-red-600/25 transition-all"
                >
                  <Send size={14} />
                  <span>Kirim Pesan</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>

            {/* Right: Compact Interactive Contact Channels */}
            <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#14151B]/95 backdrop-blur-md divide-y divide-white/[0.08] overflow-hidden shadow-xl">
              {/* Row 1: Alamat */}
              <article className="flex items-center justify-between gap-3.5 p-4 sm:p-5 hover:bg-white/[0.02] transition-colors">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center flex-shrink-0">
                    <MapPin size={19} className="text-amber-400" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                      Sekretariat &amp; Venue
                    </h3>
                    <p className="font-heading font-bold text-sm sm:text-base text-white truncate mt-0.5">
                      Karanganyar, Jawa Tengah
                    </p>
                  </div>
                </div>
                <a
                  href="https://maps.google.com/?q=FPTI+Karanganyar+Jawa+Tengah"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Buka lokasi Karanganyar di Google Maps"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-zinc-200 flex-shrink-0 transition-colors"
                >
                  <span className="hidden sm:inline">Peta</span>
                  <ExternalLink size={14} className="text-amber-400" />
                </a>
              </article>

              {/* Row 2: Email */}
              <article className="flex items-center justify-between gap-3.5 p-4 sm:p-5 hover:bg-white/[0.02] transition-colors">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center flex-shrink-0">
                    <Mail size={19} className="text-[#EF4444]" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                      Email Resmi
                    </h3>
                    <a
                      href="mailto:info@fptikaranganyar.my.id"
                      className="block font-heading font-bold text-sm sm:text-base text-white hover:text-amber-300 truncate mt-0.5 transition-colors"
                    >
                      info@fptikaranganyar.my.id
                    </a>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  aria-label="Salin alamat email FPTI Karanganyar"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-zinc-200 flex-shrink-0 cursor-pointer transition-colors"
                >
                  {copiedEmail ? (
                    <>
                      <Check size={14} className="text-emerald-400" />
                      <span className="text-emerald-300">Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy size={14} className="text-zinc-300" />
                      <span className="hidden sm:inline">Salin</span>
                    </>
                  )}
                </button>
              </article>

              {/* Row 3: Formulir & Pengurus */}
              <article className="flex items-center justify-between gap-3.5 p-4 sm:p-5 hover:bg-white/[0.02] transition-colors">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center flex-shrink-0">
                    <Phone size={19} className="text-emerald-400" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                      Layanan Pengurus &amp; Atlet
                    </h3>
                    <p className="font-heading font-bold text-sm sm:text-base text-white truncate mt-0.5">
                      Pendaftaran, Juri &amp; Informasi Event
                    </p>
                  </div>
                </div>
                <Link
                  to="/kontak"
                  aria-label="Buka halaman kontak lengkap"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-zinc-200 flex-shrink-0 transition-colors"
                >
                  <span className="hidden sm:inline">Hubungi</span>
                  <ArrowRight size={14} className="text-emerald-400" />
                </Link>
              </article>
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
