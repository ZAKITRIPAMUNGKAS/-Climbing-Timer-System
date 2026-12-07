import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Trophy, Award, Calendar, Activity, Monitor, Radio, ArrowRight, Server, Gavel, RefreshCw } from 'lucide-react'
import ObsOverlayLinks from '../components/ObsOverlayLinks'
import LocalServerModal from '../components/LocalServerModal'
import PageHeader from '../components/admin/PageHeader'
import StatusBadge from '../components/admin/StatusBadge'

function DashboardPage() {
  const [stats, setStats] = useState({
    competitions: 0,
    athletes: 0,
    activeCompetitions: 0,
    schedules: 0
  })
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState('')
  const [localServerOpen, setLocalServerOpen] = useState(false)

  const fetchStats = useCallback(async () => {
    setLoading(true)
    setFetchError('')
    try {
      const [competitionsRes, athletesRes, schedulesRes] = await Promise.all([
        fetch('/api/competitions'),
        fetch('/api/athletes'),
        fetch('/api/schedules')
      ])

      if (!competitionsRes.ok || !athletesRes.ok || !schedulesRes.ok) {
        throw new Error('Gagal memuat ringkasan data dari server.')
      }

      const [competitions, athletes, schedules] = await Promise.all([
        competitionsRes.json(),
        athletesRes.json(),
        schedulesRes.json()
      ])

      setStats({
        competitions: Array.isArray(competitions) ? competitions.length : 0,
        athletes: Array.isArray(athletes) ? athletes.length : 0,
        activeCompetitions: Array.isArray(competitions)
          ? competitions.filter((c) => c.status === 'active').length
          : 0,
        schedules: Array.isArray(schedules) ? schedules.length : 0
      })
    } catch (error) {
      console.error('Error fetching stats:', error)
      setFetchError(error?.message || 'Gagal memuat data ringkasan.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchStats()
  }, [fetchStats])

  const statCards = [
    {
      title: 'Kompetisi Boulder',
      value: stats.competitions,
      icon: Trophy,
      link: '/dashboard/competitions'
    },
    {
      title: 'Boulder Aktif',
      value: stats.activeCompetitions,
      icon: Activity,
      badge: stats.activeCompetitions > 0 ? <StatusBadge tone="success">Aktif</StatusBadge> : null,
      link: '/dashboard/competitions'
    },
    {
      title: 'Direktori Atlet',
      value: stats.athletes,
      icon: Award,
      link: '/dashboard/athletes'
    },
    {
      title: 'Jadwal Lomba',
      value: stats.schedules,
      icon: Calendar,
      link: '/dashboard/schedules'
    }
  ]

  const quickActions = [
    {
      title: 'Buka Studio Siaran',
      subtitle: 'Kendalikan stage & OBS overlay',
      icon: Radio,
      primary: true,
      to: '/dashboard/broadcast-control'
    },
    {
      title: 'Kelola Kompetisi',
      subtitle: 'Atur lomba Boulder & Speed',
      icon: Trophy,
      to: '/dashboard/competitions'
    },
    {
      title: 'Panel Penjurian',
      subtitle: 'Input skor langsung oleh juri',
      icon: Gavel,
      to: '/dashboard/judge-interface'
    },
    {
      title: 'Direktori Atlet',
      subtitle: 'Tambah atau impor data atlet',
      icon: Award,
      to: '/dashboard/athletes'
    }
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dasbor"
        description="Ringkasan aktivitas kompetisi, direktori atlet, dan jadwal FPTI Karanganyar."
        actions={
          <button
            type="button"
            onClick={() => setLocalServerOpen(true)}
            className="inline-flex items-center gap-2 min-h-[40px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-700 cursor-pointer transition-colors"
          >
            <Server size={16} className="text-slate-500" />
            <span>Mode Server Lokal</span>
          </button>
        }
      />

      {fetchError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <span>{fetchError}</span>
          <button
            type="button"
            onClick={fetchStats}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
          >
            <RefreshCw size={13} />
            Coba lagi
          </button>
        </div>
      )}

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {statCards.map((card) => {
          const Icon = card.icon
          return (
            <Link
              key={card.title}
              to={card.link}
              className="group admin-card rounded-xl p-3.5 sm:p-5 hover:border-slate-300 hover:shadow-md transition-all"
            >
              <div className="flex items-start justify-between gap-2 sm:gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-[11px] sm:text-xs font-medium text-slate-600 truncate">{card.title}</p>
                    {card.badge}
                  </div>
                  <p className="text-xl sm:text-2xl font-bold text-slate-900 mt-1.5 sm:mt-2 admin-num">
                    {loading ? '—' : card.value}
                  </p>
                </div>
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 group-hover:bg-blue-50 group-hover:text-blue-700 transition-colors">
                  <Icon size={17} className="sm:w-[19px] sm:h-[19px]" />
                </div>
              </div>
            </Link>
          )
        })}
      </div>

      {/* Quick Actions */}
      <section className="admin-card rounded-xl p-4 sm:p-5">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">Akses Cepat</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Navigasi langsung ke modul operasional yang paling sering digunakan.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {quickActions.map((action) => {
            const Icon = action.icon
            return (
              <Link
                key={action.title}
                to={action.to}
                className={`group flex items-center justify-between gap-3 p-3.5 rounded-xl border shadow-xs transition-all ${
                  action.primary
                    ? 'border-blue-200 bg-gradient-to-br from-blue-50/80 to-white hover:border-blue-300 hover:shadow-sm'
                    : 'border-slate-200 bg-white hover:bg-slate-50/80 hover:border-slate-300 hover:shadow-sm'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      action.primary
                        ? 'bg-[#1D4ED8] text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {action.title}
                    </div>
                    <div className="text-xs text-slate-600 truncate">{action.subtitle}</div>
                  </div>
                </div>
                <ArrowRight
                  size={15}
                  className="text-slate-400 group-hover:text-slate-700 transition-colors shrink-0"
                />
              </Link>
            )
          })}
        </div>
      </section>

      {/* OBS Overlay Links Section */}
      <section className="admin-card rounded-xl p-4 sm:p-5">
        <div className="flex items-center gap-2.5 mb-1">
          <Monitor size={18} className="text-slate-600 shrink-0" />
          <h2 className="text-base font-semibold text-slate-900">Tautan OBS Overlay</h2>
        </div>
        <p className="text-xs text-slate-600 mb-4">
          Gunakan URL Master Stage Overlay untuk OBS Browser Source dan kendalikan tampilannya dari Studio Siaran.
        </p>

        <ObsOverlayLinks />
      </section>

      <LocalServerModal open={localServerOpen} onClose={() => setLocalServerOpen(false)} />
    </div>
  )
}

export default DashboardPage
