import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import {
  Trophy,
  Users,
  Calendar,
  Medal,
  Target,
  Layers,
  Mountain,
  ArrowRight,
  UserCheck,
  Eye,
  Flag,
  Instagram,
  Youtube
} from 'lucide-react'
import PublicLayout from '../components/PublicLayout'
import './LandingPage.css'

function AboutPage() {
  const milestones = [
    { year: '2014', text: 'Berdiri dan resmi menjadi cabang FPTI di Karanganyar.' },
    { year: '2018', text: 'Mulai aktif mengirim atlet ke kejuaraan tingkat provinsi.' },
    { year: '2022', text: 'Peningkatan prestasi dengan perolehan medali di berbagai event.' },
    { year: '2025', text: 'Menjadi salah satu cabang dengan pembinaan atlet aktif dan berkelanjutan.' }
  ]

  const missions = [
    'Membina dan mengembangkan atlet panjat tebing.',
    'Menyelenggarakan pelatihan yang terstruktur.',
    'Mengikuti dan menyelenggarakan kejuaraan.',
    'Menanamkan nilai sportivitas, disiplin, dan kerja sama.'
  ]

  return (
    <PublicLayout>
      <div className="bg-[#111114] min-h-screen text-[#F5F5F5] font-body pt-16 selection:bg-[#DC2626] selection:text-white overflow-x-hidden">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-white/10">
          <div
            className="absolute inset-0 bg-cover bg-right sm:bg-center"
            style={{ backgroundImage: "url('/hero-livescore.jpg')" }}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-[#0F0F13]/95 via-[#0F0F13]/75 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#111114] via-transparent to-[#0E0E12]/55" />
          </div>

          <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10 py-14 sm:py-20">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="max-w-xl"
            >
              <div className="inline-flex items-center gap-2.5 mb-3">
                <span className="text-[#EF4444] font-black text-sm leading-none">/</span>
                <span className="text-[11px] font-bold tracking-[0.2em] text-zinc-300 uppercase">
                  Tentang Kami
                </span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-heading font-black italic leading-[1.03] tracking-tight mb-5">
                <span className="block text-white">FPTI</span>
                <span className="block text-[#FBBF24]">KARANGANYAR</span>
              </h1>

              <p className="text-zinc-300 text-sm sm:text-base leading-relaxed mb-7">
                Wadah resmi pengembangan atlet panjat tebing di Kabupaten Karanganyar. Membentuk
                karakter <strong className="text-white">tangguh, disiplin</strong>, dan{' '}
                <strong className="text-amber-400">berprestasi</strong>.
              </p>

              <div className="flex flex-wrap gap-3">
                <a
                  href="#profil"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#FBBF24] hover:bg-amber-300 text-slate-950 font-bold text-xs sm:text-sm shadow-lg shadow-amber-500/20 transition-all"
                >
                  <span>Profil Organisasi</span>
                  <ArrowRight size={15} />
                </a>
                <Link
                  to="/atlet"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#16161B]/80 hover:bg-[#1F1F26] border border-white/20 text-white font-bold text-xs sm:text-sm backdrop-blur-sm transition-all"
                >
                  <span>Lihat Atlet</span>
                  <UserCheck size={15} className="text-zinc-300" />
                </Link>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Floating 4-Column Stats Bar */}
        <section className="relative z-20 -mt-8 px-4 sm:px-6 lg:px-8">
          <div className="container mx-auto">
            <div className="rounded-2xl bg-[#16161B]/95 backdrop-blur-xl border border-white/10 shadow-2xl p-5 sm:p-6 grid grid-cols-2 md:grid-cols-4 gap-5">
              {[
                { icon: Users, count: '50+', label: 'Atlet Aktif', color: 'text-[#EF4444]' },
                { icon: Trophy, count: '20+', label: 'Kejuaraan', color: 'text-amber-400' },
                { icon: Calendar, count: '10+', label: 'Tahun Pengalaman', color: 'text-zinc-200' },
                { icon: Medal, count: '100+', label: 'Total Medali', color: 'text-amber-400' }
              ].map((stat, idx) => {
                const Icon = stat.icon
                return (
                  <div
                    key={idx}
                    className={`flex items-center justify-center gap-3.5 ${
                      idx > 0 ? 'md:border-l md:border-white/10' : ''
                    }`}
                  >
                    <Icon size={26} className={`${stat.color} flex-shrink-0`} />
                    <div>
                      <div className="text-2xl sm:text-3xl font-black text-white leading-none tabular-nums">
                        {stat.count}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-1">{stat.label}</div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* Profil Singkat Section */}
        <section id="profil" className="py-14 sm:py-18">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              {/* Left Image Card with Red Corner Accents */}
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
                className="lg:col-span-5"
              >
                <div className="relative rounded-2xl overflow-hidden border border-white/10 shadow-2xl h-64 sm:h-72 bg-[#18181D]">
                  <img
                    src="/beranda.jpeg"
                    alt="Arena Panjat Tebing FPTI Karanganyar"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111114]/60 via-transparent to-transparent" />
                  <div
                    aria-hidden="true"
                    className="absolute top-0 right-0 w-16 h-12 bg-gradient-to-bl from-[#EF4444] to-[#B91C1C]/70 opacity-90"
                    style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%)' }}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 w-16 h-12 bg-gradient-to-tr from-[#EF4444] to-[#B91C1C]/70 opacity-90"
                    style={{ clipPath: 'polygon(0 0, 0 100%, 100% 100%)' }}
                  />
                </div>
              </motion.div>

              {/* Right Text + 3 Pillars */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
                className="lg:col-span-7"
              >
                <div className="inline-flex items-center gap-2.5 mb-2">
                  <span className="text-[#EF4444] font-black text-sm leading-none">/</span>
                  <span className="text-[11px] font-bold tracking-[0.2em] text-zinc-300 uppercase">
                    Profil Singkat
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-heading font-extrabold text-white mb-3">
                  Tentang FPTI Karanganyar
                </h2>
                <p className="text-zinc-300 text-sm leading-relaxed mb-6">
                  FPTI Karanganyar adalah organisasi cabang dari Federasi Panjat Tebing Indonesia
                  yang berfokus pada pembinaan, pelatihan, dan pengembangan olahraga panjat tebing
                  di wilayah Karanganyar.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="flex items-center gap-3 p-3.5 rounded-xl bg-[#18181D] border border-white/10">
                    <div className="w-9 h-9 rounded-lg bg-red-500/15 border border-red-500/30 flex items-center justify-center flex-shrink-0">
                      <Target size={16} className="text-[#EF4444]" />
                    </div>
                    <span className="text-xs font-bold text-white leading-snug">
                      Pembinaan Atlet Berkelanjutan
                    </span>
                  </div>

                  <div className="flex items-center gap-3 p-3.5 rounded-xl bg-[#18181D] border border-white/10">
                    <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-400/30 flex items-center justify-center flex-shrink-0">
                      <Layers size={16} className="text-amber-400" />
                    </div>
                    <span className="text-xs font-bold text-white leading-snug">
                      Pelatihan dan Regenerasi
                    </span>
                  </div>

                  <div className="flex items-center gap-3 p-3.5 rounded-xl bg-[#18181D] border border-white/10">
                    <div className="w-9 h-9 rounded-lg bg-red-500/15 border border-red-500/30 flex items-center justify-center flex-shrink-0">
                      <Mountain size={16} className="text-[#EF4444]" />
                    </div>
                    <span className="text-xs font-bold text-white leading-snug">
                      Partisipasi Kejuaraan
                    </span>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Sejarah — Perjalanan Kami */}
        <section className="py-14 sm:py-16 bg-[#151519] border-t border-white/5">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-4">
                <div className="inline-flex items-center gap-2.5 mb-2">
                  <span className="text-[#EF4444] font-black text-sm leading-none">/</span>
                  <span className="text-[11px] font-bold tracking-[0.2em] text-zinc-300 uppercase">
                    Sejarah
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-heading font-extrabold text-white leading-tight mb-3">
                  Perjalanan Kami
                </h2>
                <p className="text-zinc-400 text-sm leading-relaxed mb-5">
                  Kilasan perjalanan FPTI Karanganyar dalam membangun ekosistem panjat tebing di
                  daerah.
                </p>
                <Link
                  to="/berita"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1C1C22] hover:bg-[#24242C] border border-white/15 text-xs font-bold text-white transition-colors"
                >
                  <span>Lihat Selengkapnya</span>
                  <ArrowRight size={14} />
                </Link>
              </div>

              <div className="lg:col-span-8 space-y-5">
                {milestones.map((item, idx) => (
                  <motion.div
                    key={item.year}
                    initial={{ opacity: 0, x: 20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: idx * 0.08, duration: 0.45 }}
                    className="flex items-start gap-4 sm:gap-5"
                  >
                    <div className="flex flex-col items-center pt-1.5">
                      <span className="w-3 h-3 rounded-full bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.8)] flex-shrink-0" />
                      {idx < milestones.length - 1 && (
                        <span className="w-px h-10 bg-amber-400/25 mt-2" />
                      )}
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-5 pb-2">
                      <span className="text-xl font-heading font-black text-amber-400 tabular-nums w-16 flex-shrink-0">
                        {item.year}
                      </span>
                      <p className="text-sm text-zinc-300 leading-relaxed">{item.text}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Visi & Misi Banner Card */}
        <section className="py-12 sm:py-16">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="relative rounded-2xl border border-red-500/25 bg-[#171215] overflow-hidden shadow-2xl p-6 sm:p-8 lg:p-10">
              <div
                className="absolute inset-0 bg-cover bg-right opacity-35 pointer-events-none"
                style={{ backgroundImage: "url('/content-bg.jpg')" }}
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#1A1013]/95 via-[#181215]/88 to-transparent pointer-events-none" />

              <div className="relative z-10">
                <div className="inline-flex items-center gap-2.5 mb-1.5">
                  <span className="text-[#EF4444] font-black text-sm leading-none">/</span>
                  <span className="text-[11px] font-bold tracking-[0.2em] text-zinc-300 uppercase">
                    Visi &amp; Misi
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-heading font-extrabold text-white mb-6">
                  Visi &amp; Misi
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-10">
                  <div className="md:col-span-5 md:border-r md:border-white/10 md:pr-8">
                    <div className="flex items-center gap-2.5 text-amber-400 font-heading font-bold text-base mb-2.5">
                      <Eye size={18} />
                      <span className="text-white">Visi</span>
                    </div>
                    <p className="text-zinc-300 text-sm leading-relaxed">
                      Menjadi pusat pembinaan panjat tebing yang unggul, berprestasi, dan berdaya
                      saing.
                    </p>
                  </div>

                  <div className="md:col-span-7">
                    <div className="flex items-center gap-2.5 text-amber-400 font-heading font-bold text-base mb-2.5">
                      <Flag size={18} />
                      <span className="text-white">Misi</span>
                    </div>
                    <ul className="space-y-2">
                      {missions.map((misi, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-sm text-zinc-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-2 flex-shrink-0" />
                          <span>{misi}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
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
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Link
                  to="/kontak"
                  aria-label="Instagram"
                  className="w-8 h-8 rounded-lg bg-[#16161B] border border-white/10 hover:border-amber-400/50 hover:text-amber-400 flex items-center justify-center transition-colors"
                >
                  <Instagram size={14} />
                </Link>
                <Link
                  to="/berita"
                  aria-label="YouTube"
                  className="w-8 h-8 rounded-lg bg-[#16161B] border border-white/10 hover:border-amber-400/50 hover:text-amber-400 flex items-center justify-center transition-colors"
                >
                  <Youtube size={14} />
                </Link>
              </div>
              <p className="text-xs text-zinc-500">
                &copy; {new Date().getFullYear()} FPTI Karanganyar. All rights reserved.
              </p>
            </div>
          </div>
        </footer>
      </div>
    </PublicLayout>
  )
}

export default AboutPage