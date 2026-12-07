import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { Gavel, Trophy, Timer, Search, Maximize2, Minimize2, LogOut } from 'lucide-react'
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom'
import Swal from 'sweetalert2'
import ScoreInputModal from '../components/ScoreInputModal'
import FinalsMatchInputModal from '../components/FinalsMatchInputModal'
import QualificationCard from '../components/QualificationCard'
import SpeedBracketView from '../components/SpeedBracketView'
import { socketManager } from '../utils/socketManager'
import { LEGACY_EVENTS } from '../constants/socketEvents'
import { useAuth } from '../hooks/useAuth'
import PageHeader from '../components/admin/PageHeader'
import StatusBadge from '../components/admin/StatusBadge'

const LAST_COMPETITION_KEY = 'fpti_judge_last_competition'
const toBool = (v) => v === 1 || v === true || v === '1'
const isDoneBoulderScore = (s) => Boolean(s && (
  toBool(s.is_finalized) || toBool(s.is_disqualified) || toBool(s.is_dns) || toBool(s.is_locked) ||
  (typeof s.status === 'string' && ['DNS', 'DSQ'].includes(s.status.toUpperCase()))
))
const sortByStartOrder = (list) => {
  if (!list.some(c => c.start_order != null)) return list
  return [...list].sort((a, b) => (a.start_order ?? Infinity) - (b.start_order ?? Infinity))
}

function JudgeInterfacePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const isFullscreen = location.pathname === '/judge-interface-fullscreen'
  const { isAdmin } = useAuth()

  const [competitions, setCompetitions] = useState([])
  const [selectedCompetition, setSelectedCompetition] = useState(null)
  const [climbers, setClimbers] = useState([])
  const [finalsMatches, setFinalsMatches] = useState([])
  const [qualificationScores, setQualificationScores] = useState([]) // For speed qualification scores
  const [activeTab, setActiveTab] = useState('qualification') // 'qualification' or 'finals'
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [showScoreModal, setShowScoreModal] = useState(false)
  const [selectedClimber, setSelectedClimber] = useState(null)
  const [showFinalsModal, setShowFinalsModal] = useState(false)
  const [selectedMatch, setSelectedMatch] = useState(null)
  // Boulder: peta skor semua jalur (key `${climberId}_${route}`) untuk progres per jalur
  const [routeScoreMap, setRouteScoreMap] = useState({})
  const [, setUnlocking] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()
  const socketRef = useRef(null)
  const restoredRef = useRef(false)

  const selectCompetition = useCallback((comp) => {
    setSelectedCompetition(comp || null)
    const next = new URLSearchParams(searchParams)
    if (comp) {
      const value = `${comp.type}-${comp.id}`
      try { localStorage.setItem(LAST_COMPETITION_KEY, value) } catch { /* noop */ }
      next.set('comp', value)
    } else {
      try { localStorage.removeItem(LAST_COMPETITION_KEY) } catch { /* noop */ }
      next.delete('comp')
    }
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

  const handleLogout = async () => {
    try {
      await fetch('/api/logout', {
        method: 'POST',
        credentials: 'include'
      })
      navigate('/login', { replace: true })
    } catch (error) {
      console.error('Logout error:', error)
    }
  }

  const toggleFullscreen = () => {
    if (isFullscreen) {
      navigate('/dashboard/judge-interface')
    } else {
      navigate('/judge-interface-fullscreen')
    }
  }

  // Define fetch functions FIRST before using them in useEffect
  const fetchCompetitions = async () => {
    try {
      const [boulderRes, speedRes] = await Promise.all([
        fetch('/api/competitions'),
        fetch('/api/speed-competitions')
      ])

      const boulder = await boulderRes.json()
      const speed = await speedRes.json()

      setCompetitions([
        ...boulder.map(c => ({ ...c, type: 'boulder' })),
        ...speed.map(c => ({ ...c, type: 'speed' }))
      ])
      setLoading(false)
    } catch (error) {
      console.error('Error fetching competitions:', error)
      setLoading(false)
    }
  }

  // Memoize fetch functions untuk prevent unnecessary re-creates
  const fetchClimbers = useCallback(async (competitionId, type) => {
    try {
      const url = type === 'speed'
        ? `/api/speed-competitions/${competitionId}/climbers`
        : `/api/competitions/${competitionId}/climbers`

      const response = await fetch(url)
      if (response.ok) {
        const data = await response.json()
        setClimbers(data)
      }
    } catch (error) {
      console.error('Error fetching climbers:', error)
    }
  }, [])

  const fetchQualificationScores = useCallback(async (competitionId) => {
    try {
      const response = await fetch(`/api/speed-competitions/${competitionId}/qualification`)
      if (response.ok) {
        const data = await response.json()
        setQualificationScores(data)
      }
    } catch (error) {
      console.error('Error fetching qualification scores:', error)
    }
  }, [])

  const fetchFinalsMatches = useCallback(async (competitionId) => {
    try {
      const response = await fetch(`/api/speed-competitions/${competitionId}/finals`)
      if (response.ok) {
        const data = await response.json()
        setFinalsMatches(data)
      }
    } catch (error) {
      console.error('Error fetching finals matches:', error)
    }
  }, [])

  // Ambil skor semua jalur (batch) untuk menghitung progres final per jalur
  const fetchRouteProgress = useCallback(async () => {
    if (!selectedCompetition || selectedCompetition.type !== 'boulder' || climbers.length === 0) return
    try {
      const total = selectedCompetition.total_boulders || 4
      const climberIds = climbers.map(c => c.id).join(',')
      const boulderNumbers = Array.from({ length: total }, (_, i) => i + 1).join(',')
      const response = await fetch(
        `/api/competitions/${selectedCompetition.id}/boulders/batch?climberIds=${climberIds}&boulderNumbers=${boulderNumbers}`,
        { cache: 'no-store' }
      )
      if (response.ok) setRouteScoreMap(await response.json())
    } catch (error) {
      console.error('Error fetching route progress:', error)
    }
  }, [selectedCompetition, climbers])

  const routeProgress = useMemo(() => {
    if (!selectedCompetition || selectedCompetition.type !== 'boulder') return {}
    const total = selectedCompetition.total_boulders || 4
    const result = {}
    for (let r = 1; r <= total; r++) {
      result[r] = climbers.filter(c => isDoneBoulderScore(routeScoreMap[`${c.id}_${r}`])).length
    }
    return result
  }, [selectedCompetition, climbers, routeScoreMap])

  useEffect(() => {
    if (selectedCompetition?.type === 'boulder' && climbers.length > 0) fetchRouteProgress()
  }, [selectedCompetition?.id, selectedCompetition?.type, climbers.length, fetchRouteProgress])

  // Pulihkan kompetisi terakhir dari ?comp=... atau localStorage
  useEffect(() => {
    if (restoredRef.current || competitions.length === 0) return
    restoredRef.current = true
    let saved = searchParams.get('comp')
    if (!saved) {
      try { saved = localStorage.getItem(LAST_COMPETITION_KEY) } catch { saved = null }
    }
    if (!saved) return
    const [type, id] = saved.split('-')
    const comp = competitions.find(c => c.type === type && c.id === parseInt(id))
    if (comp) selectCompetition(comp)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [competitions])

  useEffect(() => {
    fetchCompetitions()

    // Initialize socket connection dengan socketManager
    socketRef.current = socketManager.connect()

    return () => {
      // Cleanup handled by socketManager
    }
  }, [])

  // Separate effect for socket listener with selectedCompetition dependency
  useEffect(() => {
    const socket = socketManager.getSocket()
    if (!socket) return

    const handleQualificationUpdate = (data) => {
      if (selectedCompetition && selectedCompetition.type === 'speed' && selectedCompetition.id === data.speed_competition_id) {
        fetchQualificationScores(selectedCompetition.id)
      }
    }

    const handleFinalsUpdate = (data) => {
      if (selectedCompetition && selectedCompetition.type === 'speed' && selectedCompetition.id === data.competition_id) {
        fetchFinalsMatches(selectedCompetition.id)
      }
    }

    // Boulder score updates -> perbarui progres per jalur tanpa refetch
    const handleBoulderScoreUpdate = (data) => {
      if (selectedCompetition && selectedCompetition.type === 'boulder' && selectedCompetition.id === data.competition_id && data.score) {
        setRouteScoreMap(prev => ({
          ...prev,
          [`${data.climber_id}_${data.boulder_number}`]: data.score
        }))
      }
    }

    // Register fallback fetch on reconnect untuk speed competitions
    const reconnectKey = `judge-interface-${selectedCompetition?.id}`
    const unsubReconnect = socketManager.onReconnect(reconnectKey, () => {
      if (selectedCompetition?.type === 'speed') {
        if (activeTab === 'qualification') {
          fetchQualificationScores(selectedCompetition.id)
        } else if (activeTab === 'finals') {
          fetchFinalsMatches(selectedCompetition.id)
        }
        fetchClimbers(selectedCompetition.id, 'speed')
      } else if (selectedCompetition?.type === 'boulder') {
        fetchRouteProgress()
      }
    })

    // Use new event names with legacy fallback
    const unsubSpeedQual = socketManager.on(LEGACY_EVENTS.SPEED_QUALIFICATION_UPDATED, handleQualificationUpdate)
    const unsubSpeedFinals = socketManager.on(LEGACY_EVENTS.SPEED_FINALS_UPDATED, handleFinalsUpdate)
    const unsubBoulder = socketManager.on(LEGACY_EVENTS.SCORE_UPDATED, handleBoulderScoreUpdate)

    return () => {
      unsubSpeedQual()
      unsubSpeedFinals()
      unsubBoulder()
      unsubReconnect()
    }
  }, [selectedCompetition?.id, activeTab, fetchRouteProgress, fetchClimbers, fetchQualificationScores, fetchFinalsMatches])

  useEffect(() => {
    if (selectedCompetition) {
      if (selectedCompetition.type === 'speed') {
        // For speed competitions, always fetch climbers
        fetchClimbers(selectedCompetition.id, selectedCompetition.type)
        // Fetch qualification scores if on qualification tab
        if (activeTab === 'qualification') {
          fetchQualificationScores(selectedCompetition.id)
        }
        // Fetch finals matches if on finals tab and status is finals
        if (activeTab === 'finals' && selectedCompetition.status === 'finals') {
          fetchFinalsMatches(selectedCompetition.id)
        }
      } else {
        fetchClimbers(selectedCompetition.id, selectedCompetition.type)
      }
      if (selectedCompetition.type === 'boulder') setRouteScoreMap({})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCompetition?.id, activeTab]) // Use ID instead of entire object to prevent unnecessary re-renders

  // Handle unlock for qualification scores
  const handleUnlockQualification = async (scoreId) => {
    const { isConfirmed } = await Swal.fire({
      title: 'Konfirmasi Unlock Score',
      html: `
        <div class="text-left">
          <p class="mb-4 text-sm text-gray-700">Anda akan membuka kunci score untuk melakukan revisi.</p>
          <label class="flex items-start gap-3 cursor-pointer">
            <input type="checkbox" id="confirm-checkbox" class="mt-1 w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500">
            <span class="text-sm text-gray-800">Saya dengan sadar akan merubah nilai sebagai juri</span>
          </label>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Unlock',
      confirmButtonColor: '#3b82f6',
      cancelButtonText: 'Batal',
      allowOutsideClick: false,
      preConfirm: () => {
        const checkbox = document.getElementById('confirm-checkbox')
        if (!checkbox?.checked) {
          Swal.showValidationMessage('Silakan centang konfirmasi terlebih dahulu')
          return false
        }
        return true
      }
    })

    if (!isConfirmed) return

    try {
      setUnlocking(true)
      const response = await fetch('/api/scores/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          reason: 'User mengkonfirmasi perubahan nilai sebagai juri',
          entity_type: 'speed_qualification',
          entity_id: scoreId
        })
      })

      if (response.ok) {
        await Swal.fire({
          icon: 'success',
          title: 'Score Terbuka',
          text: 'Score dapat diedit sekarang.',
          timer: 2000,
          showConfirmButton: false
        })
        // Refresh qualification scores
        if (selectedCompetition) {
          fetchQualificationScores(selectedCompetition.id)
        }
      } else {
        const error = await response.json()
        await Swal.fire({
          icon: 'error',
          title: 'Unlock Gagal',
          text: error.error || 'Gagal membuka kunci score'
        })
      }
    } catch (error) {
      console.error('Error unlocking score:', error)
      await Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'Gagal membuka kunci score'
      })
    } finally {
      setUnlocking(false)
    }
  }

  // Handle unlock for finals matches
  const handleUnlockFinalsMatch = async (matchId) => {
    const { isConfirmed } = await Swal.fire({
      title: 'Konfirmasi Unlock Match',
      html: `
        <div class="text-left">
          <p class="mb-4 text-sm text-gray-700">Anda akan membuka kunci match untuk melakukan revisi.</p>
          <label class="flex items-start gap-3 cursor-pointer">
            <input type="checkbox" id="confirm-checkbox" class="mt-1 w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500">
            <span class="text-sm text-gray-800">Saya dengan sadar akan merubah nilai sebagai juri</span>
          </label>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Unlock',
      confirmButtonColor: '#3b82f6',
      cancelButtonText: 'Batal',
      allowOutsideClick: false,
      preConfirm: () => {
        const checkbox = document.getElementById('confirm-checkbox')
        if (!checkbox?.checked) {
          Swal.showValidationMessage('Silakan centang konfirmasi terlebih dahulu')
          return false
        }
        return true
      }
    })

    if (!isConfirmed) return

    try {
      setUnlocking(true)
      const response = await fetch('/api/scores/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          reason: 'User mengkonfirmasi perubahan nilai sebagai juri',
          entity_type: 'speed_final',
          entity_id: matchId
        })
      })

      if (response.ok) {
        await Swal.fire({
          icon: 'success',
          title: 'Match Terbuka',
          text: 'Match dapat diedit sekarang.',
          timer: 2000,
          showConfirmButton: false
        })
        // Refresh finals matches
        if (selectedCompetition) {
          fetchFinalsMatches(selectedCompetition.id)
        }
      } else {
        const error = await response.json()
        await Swal.fire({
          icon: 'error',
          title: 'Unlock Gagal',
          text: error.error || 'Gagal membuka kunci match'
        })
      }
    } catch (error) {
      console.error('Error unlocking match:', error)
      await Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'Gagal membuka kunci match'
      })
    } finally {
      setUnlocking(false)
    }
  }

  const filteredClimbers = climbers.filter(climber =>
    climber.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    climber.bib_number.toString().includes(searchQuery)
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  return (
    <div className={isFullscreen ? "min-h-screen bg-slate-50" : "space-y-6"}>
      {/* Fullscreen Header */}
      {isFullscreen && (
        <div className="bg-white border-b border-slate-200 sticky top-0 z-20">
          <div className="px-4 sm:px-6 py-3">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <Gavel size={22} className="text-slate-700" />
                  <span>Panel Penjurian</span>
                </h1>
                <StatusBadge tone="accent">Mode Layar Penuh</StatusBadge>
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="flex-1 sm:flex-none min-h-[40px] px-3.5 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors flex items-center justify-center gap-2 text-sm font-medium cursor-pointer"
                  title="Keluar Mode Layar Penuh"
                >
                  <Minimize2 size={16} />
                  <span>Keluar Layar Penuh</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex-1 sm:flex-none min-h-[40px] px-3.5 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center justify-center gap-2 text-sm font-medium cursor-pointer"
                >
                  <LogOut size={16} />
                  <span>Keluar</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Regular Header (if not fullscreen) */}
      {!isFullscreen && (
        <PageHeader
          title="Panel Penjurian"
          description="Pilih kompetisi Boulder atau Speed untuk memasukkan dan memantau skor juri."
          actions={
            <button
              type="button"
              onClick={toggleFullscreen}
              className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-lg transition-colors text-sm font-semibold cursor-pointer"
              title="Masuk Mode Layar Penuh"
            >
              <Maximize2 size={16} />
              <span>Mode Layar Penuh</span>
            </button>
          }
        />
      )}

      <div className={isFullscreen ? 'p-4 sm:p-6' : ''}>

      {/* Competition Selection */}
      <div className="admin-card rounded-xl p-4 sm:p-5">
        <label htmlFor="judge-competition-select" className="block text-sm font-semibold text-slate-800 mb-2">
          Pilih Kompetisi
        </label>
        <select
          id="judge-competition-select"
          value={selectedCompetition ? `${selectedCompetition.type}-${selectedCompetition.id}` : ''}
          onChange={(e) => {
            const value = e.target.value
            if (!value) {
              selectCompetition(null)
              return
            }
            const [type, id] = value.split('-')
            const comp = competitions.find(c => c.type === type && c.id === parseInt(id))
            selectCompetition(comp || null)
            // Reset to qualification tab for speed competitions
            if (comp && comp.type === 'speed') {
              setActiveTab('qualification')
            }
          }}
          className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#1D4ED8]"
        >
          <option value="">-- Pilih kompetisi untuk memulai penilaian --</option>
          {competitions.map((comp) => (
            <option key={`${comp.type}-${comp.id}`} value={`${comp.type}-${comp.id}`}>
              {comp.name} ({comp.type === 'boulder' ? 'Boulder' : 'Speed'})
            </option>
          ))}
        </select>
      </div>

          {/* Score Input */}
      {selectedCompetition && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 mt-4 sm:mt-6">
          <div className="p-4 sm:p-6 border-b border-gray-200">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-0">
              <div>
                <h3 className="text-base sm:text-lg font-semibold text-gray-900">{selectedCompetition.name}</h3>
                <p className="text-xs sm:text-sm text-gray-600 capitalize">{selectedCompetition.type} Competition</p>
              </div>
              <div className="flex items-center gap-2">
                {selectedCompetition.type === 'boulder' ? (
                  <Trophy className="text-blue-600" size={20} />
                ) : (
                  <Timer className="text-purple-600" size={20} />
                )}
              </div>
            </div>
          </div>

          {/* Tabs for Speed Competitions */}
          {selectedCompetition.type === 'speed' && (
            <div className="p-4 sm:p-6 border-b border-gray-200">
              <div className="inline-flex bg-gray-100 rounded-lg p-1 gap-1 w-full sm:w-auto">
                <button
                  onClick={() => {
                    setActiveTab('qualification')
                    fetchClimbers(selectedCompetition.id, selectedCompetition.type)
                    fetchQualificationScores(selectedCompetition.id)
                  }}
                  className={`flex-1 sm:flex-none px-3 sm:px-4 py-2 text-sm sm:text-base font-semibold transition-all rounded-md ${
                    activeTab === 'qualification'
                      ? 'bg-white shadow text-gray-900'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  Qualification
                </button>
                {selectedCompetition.status === 'finals' && (
                  <button
                    onClick={() => {
                      setActiveTab('finals')
                      fetchFinalsMatches(selectedCompetition.id)
                    }}
                    className={`flex-1 sm:flex-none px-3 sm:px-4 py-2 text-sm sm:text-base font-semibold transition-all rounded-md ${
                      activeTab === 'finals'
                        ? 'bg-white shadow text-gray-900'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    Finals
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Search */}
          <div className="p-4 sm:p-6 border-b border-gray-200">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
              <input
                type="text"
                placeholder={
                  activeTab === 'finals'
                    ? "Search match by climber name or stage..."
                    : "Search climber by name or bib number..."
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 sm:pl-10 pr-4 py-2 text-sm sm:text-base border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Boulder Route Selection */}
          {selectedCompetition && selectedCompetition.type === 'boulder' && !showScoreModal && (
            <div className="p-4 sm:p-6">
              <h4 className="text-sm font-medium text-gray-700 mb-4">Pilih Jalur (Route) untuk Dinilai</h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Array.from({ length: selectedCompetition.total_boulders || 4 }, (_, i) => {
                  const routeNum = i + 1
                  const done = routeProgress[routeNum] || 0
                  const total = climbers.length
                  const complete = total > 0 && done >= total
                  return (
                    <button
                      key={routeNum}
                      onClick={() => {
                        navigate(`/judge-interface/boulder/${selectedCompetition.id}/route/${routeNum}`)
                      }}
                      className={`min-h-[72px] px-4 py-3 text-white rounded-lg active:scale-95 transition-all shadow-md flex flex-col items-center justify-center gap-1 ${
                        complete ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
                      }`}
                    >
                      <span className="font-semibold text-lg">Jalur {routeNum}</span>
                      <span className="text-xs font-semibold tabular-nums opacity-90">
                        {complete ? '✓ ' : ''}{done}/{total} final
                      </span>
                      <span className="w-full h-1 rounded-full bg-white/25 overflow-hidden" aria-hidden="true">
                        <span className="block h-1 bg-white" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Content: Finals Matches or Climbers List */}
          {activeTab === 'finals' && selectedCompetition.status === 'finals' ? (
            <div className="p-4 sm:p-6">
              {finalsMatches.length === 0 ? (
                <div className="text-center py-8 sm:py-12">
                  <p className="text-sm sm:text-base text-gray-500">No finals matches found</p>
                  <p className="text-xs sm:text-sm text-gray-400 mt-2">
                    Generate bracket first from Manage Competitions
                  </p>
                </div>
              ) : (
                <>
                  {isAdmin && (
                  <div className="mb-4 flex justify-end">
                    <button
                      onClick={async () => {
                        if (!selectedCompetition) return
                        try {
                          const response = await fetch(
                            `/api/speed-competitions/${selectedCompetition.id}/finals/recalculate-winners`,
                            {
                              method: 'POST',
                              credentials: 'include'
                            }
                          )
                          const data = await response.json()
                          if (response.ok) {
                            Swal.fire({
                              icon: 'success',
                              title: 'Winners Recalculated',
                              text: `Updated ${data.updated_count} match${data.updated_count !== 1 ? 'es' : ''}`,
                              timer: 2000,
                              showConfirmButton: false
                            })
                            // Refresh finals matches
                            fetchFinalsMatches(selectedCompetition.id)
                          } else {
                            Swal.fire({
                              icon: 'error',
                              title: 'Error',
                              text: data.error || 'Failed to recalculate winners'
                            })
                          }
                        } catch (error) {
                          console.error('Error recalculating winners:', error)
                          Swal.fire({
                            icon: 'error',
                            title: 'Error',
                            text: 'Failed to recalculate winners'
                          })
                        }
                      }}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium flex items-center gap-2"
                    >
                      <Trophy size={16} />
                      Recalculate Winners
                    </button>
                  </div>
                  )}
                  <SpeedBracketView
                  matches={finalsMatches.filter(match => {
                    if (!searchQuery) return true
                    const query = searchQuery.toLowerCase()
                    return (
                      match.climber_a_name?.toLowerCase().includes(query) ||
                      match.climber_b_name?.toLowerCase().includes(query) ||
                      match.stage?.toLowerCase().includes(query)
                    )
                  })}
                  onMatchClick={(match) => {
                    setSelectedMatch(match)
                    setShowFinalsModal(true)
                  }}
                  onUnlock={handleUnlockFinalsMatch}
                />
                </>
              )}
            </div>
          ) : activeTab === 'qualification' && selectedCompetition.type === 'speed' ? (
            <div className="p-4 sm:p-6">
              {/* Show climbers without scores first (for input) */}
              {climbers.length > 0 && (
                <>
                  {climbers
                    .filter(climber => {
                      // Show climbers that don't have scores yet
                      const hasScore = qualificationScores.some(s => s.climber_id === climber.id)
                      if (hasScore) return false

                      if (!searchQuery) return true
                      const query = searchQuery.toLowerCase()
                      return (
                        climber.name?.toLowerCase().includes(query) ||
                        climber.bib_number?.toString().includes(query) ||
                        climber.team?.toLowerCase().includes(query)
                      )
                    })
                    .length > 0 && (
                    <div className="mb-6">
                      <h4 className="text-sm font-semibold text-gray-700 mb-3">Climbers - Input Score</h4>
                      <div className="space-y-2">
                        {climbers
                          .filter(climber => {
                            const hasScore = qualificationScores.some(s => s.climber_id === climber.id)
                            if (hasScore) return false

                            if (!searchQuery) return true
                            const query = searchQuery.toLowerCase()
                            return (
                              climber.name?.toLowerCase().includes(query) ||
                              climber.bib_number?.toString().includes(query) ||
                              climber.team?.toLowerCase().includes(query)
                            )
                          })
                          .map((climber) => (
                            <div key={climber.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 border border-gray-200 rounded-lg hover:shadow-md transition-shadow bg-gray-50">
                              <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                                  <span className="px-2 sm:px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs sm:text-sm font-semibold">
                                    #{climber.bib_number}
                                  </span>
                                  <h4 className="font-semibold text-gray-900 text-sm sm:text-base truncate">{climber.name}</h4>
                                  {climber.team && (
                                    <span className="text-xs sm:text-sm text-gray-600">• {climber.team}</span>
                                  )}
                                </div>
                              </div>
                              <button
                                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                                onClick={() => {
                                  setSelectedClimber(climber)
                                  setShowScoreModal(true)
                                }}
                              >
                                Input Score
                              </button>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Show scores (existing scores) */}
              {qualificationScores.length === 0 ? (
                climbers.filter(c => !qualificationScores.some(s => s.climber_id === c.id)).length === 0 && (
                  <div className="text-center py-8 sm:py-12">
                    <p className="text-sm sm:text-base text-gray-500">No qualification scores found</p>
                    <p className="text-xs sm:text-sm text-gray-400 mt-2">
                      {searchQuery ? 'Try a different search term' : 'Scores will appear here once entered'}
                    </p>
                  </div>
                )
              ) : (
                <>
                  {qualificationScores
                    .filter(score => {
                      if (!searchQuery) return true
                      const query = searchQuery.toLowerCase()
                      return (
                        score.name?.toLowerCase().includes(query) ||
                        score.bib_number?.toString().includes(query) ||
                        score.team?.toLowerCase().includes(query)
                      )
                    })
                    .length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-gray-700 mb-3">Qualification Scores</h4>
                      <div className="space-y-3">
                        {qualificationScores
                          .filter(score => {
                            if (!searchQuery) return true
                            const query = searchQuery.toLowerCase()
                            return (
                              score.name?.toLowerCase().includes(query) ||
                              score.bib_number?.toString().includes(query) ||
                              score.team?.toLowerCase().includes(query)
                            )
                          })
                          .map((score, index) => (
                            <div key={score.climber_id || score.id || index} className="transition-transform duration-200 hover:scale-[1.005]">
                              <QualificationCard
                                score={score}
                                index={index}
                                onUnlock={handleUnlockQualification}
                                onEdit={(scoreData) => {
                                  // Find climber from climbers list or create a mock climber object
                                  const climber = climbers.find(c => c.id === scoreData.climber_id) || {
                                    id: scoreData.climber_id,
                                    name: scoreData.name,
                                    bib_number: scoreData.bib_number,
                                    team: scoreData.team
                                  }
                                  setSelectedClimber(climber)
                                  setShowScoreModal(true)
                                }}
                              />
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            <div className="p-4 sm:p-6">
              {filteredClimbers.length === 0 ? (
                <div className="text-center py-8 sm:py-12">
                  <p className="text-sm sm:text-base text-gray-500">No climbers found</p>
                  <p className="text-xs sm:text-sm text-gray-400 mt-2">
                    {searchQuery ? 'Try a different search term' : 'Add climbers to this competition first'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredClimbers.map((climber) => (
                    <div key={climber.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 border border-gray-200 rounded-lg hover:shadow-md transition-shadow">
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                          <span className="px-2 sm:px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs sm:text-sm font-semibold">
                            #{climber.bib_number}
                          </span>
                          <h4 className="font-semibold text-gray-900 text-sm sm:text-base truncate">{climber.name}</h4>
                          {climber.team && (
                            <span className="text-xs sm:text-sm text-gray-600">• {climber.team}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <button
                          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                          onClick={() => {
                            setSelectedClimber(climber)
                            setShowScoreModal(true)
                          }}
                        >
                          Input Score
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Info */}
      {!selectedCompetition && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 text-center">
          <Gavel className="mx-auto mb-4 text-blue-600" size={48} />
          <p className="text-blue-800 font-semibold mb-2">Select a competition to start</p>
          <p className="text-sm text-blue-600">Choose a competition from the dropdown above to input scores</p>
        </div>
      )}

      {/* Score Input Modal */}
      {showScoreModal && selectedClimber && selectedCompetition && (
        <ScoreInputModal
          key={selectedClimber.id} // Remount per peserta
          isOpen={showScoreModal}
          onClose={() => {
            setShowScoreModal(false)
            setSelectedClimber(null)
          }}
          climber={selectedClimber}
          competition={selectedCompetition}
          onSuccess={(result) => {
            if (selectedCompetition.type === 'speed') {
              if (activeTab === 'qualification') fetchQualificationScores(selectedCompetition.id)
              fetchClimbers(selectedCompetition.id, selectedCompetition.type)
              // Setelah simpan kualifikasi -> tutup & buka peserta berikutnya sesuai urutan start
              if (result?.type === 'speed_saved') {
                const ordered = sortByStartOrder(climbers)
                const idx = ordered.findIndex(c => c.id === selectedClimber.id)
                const next = idx !== -1 ? ordered[idx + 1] : null
                if (next) {
                  setSelectedClimber(next)
                } else {
                  setShowScoreModal(false)
                  setSelectedClimber(null)
                  Swal.fire({
                    icon: 'success',
                    title: 'Selesai',
                    text: 'Peserta terakhir sesuai urutan start sudah disimpan.',
                    timer: 1800,
                    showConfirmButton: false
                  })
                }
              }
            } else if (selectedCompetition.type === 'boulder') {
              fetchRouteProgress()
            }
          }}
        />
      )}

      {/* Finals Match Input Modal */}
      {showFinalsModal && selectedMatch && selectedCompetition && (
        <FinalsMatchInputModal
          isOpen={showFinalsModal}
          onClose={() => {
            setShowFinalsModal(false)
            setSelectedMatch(null)
          }}
          match={selectedMatch}
          competition={selectedCompetition}
          onSuccess={() => {
            // Refresh finals matches
            fetchFinalsMatches(selectedCompetition.id)
          }}
        />
      )}
      </div>
    </div>
  )
}

export default JudgeInterfacePage

