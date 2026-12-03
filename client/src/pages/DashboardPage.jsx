import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Trophy, Users, Calendar, TrendingUp, Monitor, Radio, ArrowRight, Server } from 'lucide-react'
import ObsOverlayLinks from '../components/ObsOverlayLinks'
import LocalServerModal from '../components/LocalServerModal'

function DashboardPage() {
  const [stats, setStats] = useState({
    competitions: 0,
    athletes: 0,
    activeCompetitions: 0,
    schedules: 0
  })
  const [loading, setLoading] = useState(true)
  const [localServerOpen, setLocalServerOpen] = useState(false)

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [competitionsRes, athletesRes, schedulesRes] = await Promise.all([
          fetch('/api/competitions'),
          fetch('/api/athletes'),
          fetch('/api/schedules')
        ])

        const competitions = await competitionsRes.json()
        const athletes = await athletesRes.json()
        const schedules = await schedulesRes.json()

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
      } finally {
        setLoading(false)
      }
    }
    fetchStats()
  }, [])

  const statCards = [
    {
      title: 'Total Competitions',
      value: stats.competitions,
      icon: Trophy,
      iconBg: 'bg-blue-50 text-blue-600 ring-1 ring-blue-100',
      borderHover: 'hover:border-blue-300',
      link: '/dashboard/competitions'
    },
    {
      title: 'Active Competitions',
      value: stats.activeCompetitions,
      icon: TrendingUp,
      iconBg: 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100',
      borderHover: 'hover:border-emerald-300',
      link: '/dashboard/competitions'
    },
    {
      title: 'Total Athletes',
      value: stats.athletes,
      icon: Users,
      iconBg: 'bg-violet-50 text-violet-600 ring-1 ring-violet-100',
      borderHover: 'hover:border-violet-300',
      link: '/dashboard/athletes'
    },
    {
      title: 'Schedules',
      value: stats.schedules,
      icon: Calendar,
      iconBg: 'bg-amber-50 text-amber-600 ring-1 ring-amber-100',
      borderHover: 'hover:border-amber-300',
      link: '/dashboard/schedules'
    }
  ]

  const quickActions = [
    {
      title: 'Broadcast Control',
      subtitle: 'Kendalikan stage & OBS live',
      icon: Radio,
      iconClass: 'bg-red-50 text-red-600',
      hoverClass: 'hover:border-red-300 hover:bg-red-50/40',
      to: '/dashboard/broadcast-control'
    },
    {
      title: 'Manage Competitions',
      subtitle: 'Buat & kelola lomba Boulder/Speed',
      icon: Trophy,
      iconClass: 'bg-blue-50 text-blue-600',
      hoverClass: 'hover:border-blue-300 hover:bg-blue-50/40',
      to: '/dashboard/competitions'
    },
    {
      title: 'Manage Athletes',
      subtitle: 'Tambah atau unggah data atlet',
      icon: Users,
      iconClass: 'bg-violet-50 text-violet-600',
      hoverClass: 'hover:border-violet-300 hover:bg-violet-50/40',
      to: '/dashboard/athletes'
    },
    {
      title: 'Judge Interface',
      subtitle: 'Input skor langsung oleh juri',
      icon: TrendingUp,
      iconClass: 'bg-emerald-50 text-emerald-600',
      hoverClass: 'hover:border-emerald-300 hover:bg-emerald-50/40',
      to: '/dashboard/judge-interface'
    }
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-600" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon
          return (
            <Link
              key={card.title}
              to={card.link}
              className={`group bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-200/90 ${card.borderHover} hover:shadow-md transition-all`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-500 truncate">{card.title}</p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1 tabular-nums">
                    {card.value}
                  </p>
                </div>
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105 ${card.iconBg}`}>
                  <Icon size={21} />
                </div>
              </div>
            </Link>
          )
        })}
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/90">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
          <h2 className="text-base sm:text-lg font-bold text-slate-900">Quick Actions</h2>
          <button
            type="button"
            onClick={() => setLocalServerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 text-xs font-bold text-[#2538EB] cursor-pointer transition-colors"
          >
            <Server size={14} /> Mode Server Lokal (Anti-Lag)
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-4 gap-3.5">
          {quickActions.map((action) => {
            const Icon = action.icon
            return (
              <Link
                key={action.title}
                to={action.to}
                className={`group flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 transition-all ${action.hoverClass}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${action.iconClass}`}>
                    <Icon size={19} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 truncate">{action.title}</div>
                    <div className="text-xs text-slate-500 truncate">{action.subtitle}</div>
                  </div>
                </div>
                <ArrowRight
                  size={15}
                  className="text-slate-400 group-hover:text-slate-700 group-hover:translate-x-0.5 transition-all flex-shrink-0"
                />
              </Link>
            )
          })}
        </div>
      </div>

      {/* OBS Overlay Links Section */}
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/90">
        <div className="flex items-center gap-2.5 mb-1.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0">
            <Monitor size={18} />
          </div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900">OBS Overlay Links</h2>
        </div>
        <p className="text-xs sm:text-sm text-slate-500 mb-4">
          Salin URL Master Stage Overlay di bawah ini untuk OBS Browser Source, lalu kendalikan seluruh tampilan siaran dari Broadcast Control Desk.
        </p>

        <ObsOverlayLinks />
      </div>

      <LocalServerModal open={localServerOpen} onClose={() => setLocalServerOpen(false)} />
    </div>
  )
}

export default DashboardPage
