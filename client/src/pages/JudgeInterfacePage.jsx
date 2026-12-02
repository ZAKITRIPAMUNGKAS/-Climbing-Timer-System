import { useState, useEffect, useRef, useCallback } from 'react'
import { Gavel, Trophy, Timer, Search, Maximize2, Minimize2, LogOut } from 'lucide-react'
import { useNavigate, useLocation } from 'react-router-dom'
import Swal from 'sweetalert2'
import ScoreInputModal from '../components/ScoreInputModal'
import FinalsMatchInputModal from '../components/FinalsMatchInputModal'
import QualificationCard from '../components/QualificationCard'
import SpeedBracketView from '../components/SpeedBracketView'
import { socketManager } from '../utils/socketManager'
import { SOCKET_EVENTS, LEGACY_EVENTS } from '../constants/socketEvents'
import { useAuth } from '../hooks/useAuth'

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
  // For boulder route-based judging
  const [selectedBoulderRoute, setSelectedBoulderRoute] = useState(null)
  const [climberScores, setClimberScores] = useState({}) // Store scores for each climber
  const [unlocking, setUnlocking] = useState(false)
  const socketRef = useRef(null)

  // Find next unjudged climber for a route
  const findNextUnjudgedClimber = (routeNum) => {
    if (!climbers.length) return null
    
    for (const climber of climbers) {
      const score = climberScores[climber.id]
      if (!score) return climber // No score yet
      
      const isFinalized = score.is_finalized === 1 || score.is_finalized === true
      const isDisqualified = score.is_disqualified === 1 || score.is_disqualified === true
      
      // Check if this climber's score for this route is finalized
      // We need to check the specific route score
      if (!isFinalized || (isDisqualified && !isFinalized)) {
        return climber
      }
    }
    return null // All climbers are judged
  }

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

  // Memoized fetch function untuk prevent re-creation
  const fetchClimberScoresForRoute = useCallback(async () => {
    if (!selectedCompetition || !selectedBoulderRoute || climbers.length === 0) return
    
    try {
      // Use batch endpoint to fetch all climber scores for the route in a single request (much faster)
      const climberIds = climbers.map(c => c.id).join(',')
      const response = await fetch(
        `/api/competitions/${selectedCompetition.id}/boulders/batch?climberIds=${climberIds}&boulderNumbers=${selectedBoulderRoute}`,
        { cache: 'no-store' } // Prevent caching for real-time updates
      )
      
      if (response.ok) {
        const scoreMap = await response.json()
        const scores = {}
        climbers.forEach(climber => {
          const key = `${climber.id}_${selectedBoulderRoute}`
          scores[climber.id] = scoreMap[key] || {
            id: null,
            competition_id: selectedCompetition.id,
            climber_id: climber.id,
            boulder_number: selectedBoulderRoute,
            attempts: 0,
            reached_zone: false,
            reached_top: false,
            zone_attempt: null,
            top_attempt: null,
            is_finalized: false,
            is_disqualified: false
          }
        })
        setClimberScores(scores)
      } else {
        // Fallback to parallel individual requests if batch endpoint fails (faster than sequential)
        const promises = climbers.map(climber =>
          fetch(`/api/competitions/${selectedCompetition.id}/climbers/${climber.id}/boulders/${selectedBoulderRoute}`, { cache: 'no-store' })
            .then(res => res.ok ? res.json() : null)
            .catch(() => null)
        )
        const scoreResults = await Promise.all(promises)
        const scores = {}
        climbers.forEach((climber, index) => {
          scores[climber.id] = scoreResults[index] || {
            id: null,
            competition_id: selectedCompetition.id,
            climber_id: climber.id,
            boulder_number: selectedBoulderRoute,
            attempts: 0,
            reached_zone: false,
            reached_top: false,
            zone_attempt: null,
            top_attempt: null,
            is_finalized: false,
            is_disqualified: false
          }
        })
        setClimberScores(scores)
      }
    } catch (error) {
      console.error('Error fetching climber scores:', error)
    }
  }, [selectedCompetition, selectedBoulderRoute, climbers])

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
    
    // Listen for boulder score updates - update scores without refetching climbers
    const handleBoulderScoreUpdate = (data) => {
      if (selectedCompetition && selectedCompetition.type === 'boulder' && selectedCompetition.id === data.competition_id) {
        // Update climberScores state directly from socket data instead of refetching
        if (data.boulder_number === selectedBoulderRoute && data.score) {
          setClimberScores(prev => ({
            ...prev,
            [data.climber_id]: data.score
          }))
        }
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
      } else if (selectedCompetition?.type === 'boulder' && selectedBoulderRoute) {
        fetchClimberScoresForRoute()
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
  }, [selectedCompetition?.id, selectedBoulderRoute, activeTab, fetchClimberScoresForRoute, fetchClimbers, fetchQualificationScores, fetchFinalsMatches])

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
      // Reset selected route when competition changes
      if (selectedCompetition.type === 'boulder') {
        setSelectedBoulderRoute(null)
        setClimberScores({})
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCompetition?.id, activeTab]) // Use ID instead of entire object to prevent unnecessary re-renders

  // Fetch scores for all climbers when route is selected (for boulder)
  // REMOVED climbers from dependency to prevent infinite loop
  // climbers array reference changes every fetch, causing re-renders
  useEffect(() => {
    if (selectedCompetition && selectedCompetition.type === 'boulder' && selectedBoulderRoute && climbers.length > 0 && showScoreModal) {
      // Only fetch when modal is open to avoid unnecessary calls
      fetchClimberScoresForRoute()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBoulderRoute, selectedCompetition?.id, showScoreModal, fetchClimberScoresForRoute]) // Added fetchClimberScoresForRoute to deps

  // Get next/previous unjudged climber for current route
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

  const getNextUnjudgedClimber = (currentClimberId, direction = 'next') => {
    if (!selectedBoulderRoute) return null
    
    const currentIndex = climbers.findIndex(c => c.id === currentClimberId)
    if (currentIndex === -1) return null

    const startIndex = direction === 'next' ? currentIndex + 1 : currentIndex - 1
    const endIndex = direction === 'next' ? climbers.length : -1
    const step = direction === 'next' ? 1 : -1

    for (let i = startIndex; i !== endIndex; i += step) {
      const climber = climbers[i]
      const score = climberScores[climber.id]
      
      // If no score, this climber hasn't been judged yet
      if (!score) return climber
      
      // Check if finalized for this route
      const isFinalized = score.is_finalized === 1 || score.is_finalized === true
      if (!isFinalized) {
        return climber
      }
    }
    
    // If all remaining climbers are judged, wrap around
    if (direction === 'next') {
      // Try from beginning
      for (let i = 0; i < currentIndex; i++) {
        const climber = climbers[i]
        const score = climberScores[climber.id]
        if (!score) return climber
        const isFinalized = score.is_finalized === 1 || score.is_finalized === true
        if (!isFinalized) return climber
      }
    } else {
      // Try from end
      for (let i = climbers.length - 1; i > currentIndex; i--) {
        const climber = climbers[i]
        const score = climberScores[climber.id]
        if (!score) return climber
        const isFinalized = score.is_finalized === 1 || score.is_finalized === true
        if (!isFinalized) return climber
      }
    }
    
    return null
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
        <div className="bg-white border-b border-gray-200 sticky top-0 z-20 shadow-sm">
          <div className="px-4 sm:px-6 py-3 sm:py-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-0">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-4">
                <h2 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center gap-2">
                  <Gavel size={24} className="text-blue-600 sm:w-7 sm:h-7" />
                  <span>Judge Interface</span>
                </h2>
                <span className="px-2 sm:px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-semibold">
                  Fullscreen Mode
                </span>
              </div>
              <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
                <button
                  onClick={toggleFullscreen}
                  className="flex-1 sm:flex-none px-3 sm:px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors flex items-center justify-center gap-2 text-sm"
                  title="Exit Fullscreen"
                >
                  <Minimize2 size={18} />
                  <span className="hidden sm:inline">Exit Fullscreen</span>
                </button>
                <button
                  onClick={handleLogout}
                  className="flex-1 sm:flex-none px-3 sm:px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center justify-center gap-2 text-sm"
                >
                  <LogOut size={18} />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Regular Header (if not fullscreen) */}
      {!isFullscreen && (
        <div>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center gap-2">
                <Gavel size={24} className="text-blue-600 sm:w-7 sm:h-7" />
                Judge Interface
              </h2>
              <p className="text-sm sm:text-base text-gray-600 mt-1">Input scores for competitions</p>
            </div>
            <button
              onClick={toggleFullscreen}
              className="w-full sm:w-auto px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 text-sm sm:text-base"
              title="Enter Fullscreen Mode"
            >
              <Maximize2 size={18} />
              <span className="hidden sm:inline">Fullscreen</span>
            </button>
          </div>
        </div>
      )}

      <div className={isFullscreen ? "p-3 sm:p-4 lg:p-6" : ""}>

      {/* Competition Selection */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Select Competition
        </label>
        <select
          value={selectedCompetition ? `${selectedCompetition.type}-${selectedCompetition.id}` : ''}
          onChange={(e) => {
            const value = e.target.value
            if (!value) {
              setSelectedCompetition(null)
              return
            }
            const [type, id] = value.split('-')
            const comp = competitions.find(c => c.type === type && c.id === parseInt(id))
            setSelectedCompetition(comp || null)
            // Reset to qualification tab for speed competitions
            if (comp && comp.type === 'speed') {
              setActiveTab('qualification')
            }
          }}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">-- Select Competition --</option>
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
          {selectedCompetition && selectedCompetition.type === 'boulder' && !selectedBoulderRoute && !showScoreModal && (
            <div className="p-4 sm:p-6">
              <h4 className="text-sm font-medium text-gray-700 mb-4">Pilih Jalur (Route) untuk Dinilai</h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Array.from({ length: selectedCompetition.total_boulders || 4 }, (_, i) => {
                  const routeNum = i + 1
                  return (
                    <button
                      key={routeNum}
                      onClick={() => {
                        // Navigate to dedicated page instead of opening modal
                        navigate(`/judge-interface/boulder/${selectedCompetition.id}/route/${routeNum}`)
                      }}
                      className="px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 active:scale-95 transition-all font-semibold text-lg shadow-md"
                    >
                      Jalur {routeNum}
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
          key={`${selectedClimber.id}-${selectedBoulderRoute}`} // Force re-render when climber or route changes
          isOpen={showScoreModal}
          onClose={() => {
            setShowScoreModal(false)
            setSelectedClimber(null)
            // Reset route selection when closing modal
            if (selectedCompetition.type === 'boulder') {
              setSelectedBoulderRoute(null)
              setClimberScores({})
            }
          }}
          climber={selectedClimber}
          competition={selectedCompetition}
          boulderRoute={selectedBoulderRoute}
          allClimbers={climbers}
          climberScores={climberScores}
          onNavigateClimber={(direction) => {
            if (!selectedClimber || !selectedBoulderRoute) return
            const nextClimber = getNextUnjudgedClimber(selectedClimber.id, direction)
            if (nextClimber) {
              setSelectedClimber(nextClimber)
              // Scores are cached in climberScores state, no need to refetch immediately
              // Only fetch if score not in cache
              if (!climberScores[nextClimber.id]) {
                fetchClimberScoresForRoute()
              }
            } else {
              // Show message if no more unjudged climbers
              Swal.fire({
                icon: 'info',
                title: 'Tidak ada peserta lain',
                text: direction === 'next' 
                  ? 'Tidak ada peserta berikutnya yang belum dinilai'
                  : 'Tidak ada peserta sebelumnya yang belum dinilai',
                timer: 2000,
                showConfirmButton: false
              })
            }
          }}
          onSuccess={(action) => {
            // Refresh qualification scores for speed competitions
            if (selectedCompetition.type === 'speed' && activeTab === 'qualification') {
              fetchQualificationScores(selectedCompetition.id)
              fetchClimbers(selectedCompetition.id, selectedCompetition.type)
            }
            // Refresh climbers or scores if needed
            if (selectedCompetition.type === 'boulder' && selectedBoulderRoute) {
              // Auto-advance to next climber if action is 'finalize' (or 'top' which auto-finalizes)
              if (action === 'finalize') {
                // Optimistically update climberScores state based on action
                setClimberScores(prev => {
                  const updated = { ...prev }
                  if (updated[selectedClimber.id]) {
                    updated[selectedClimber.id] = {
                      ...updated[selectedClimber.id],
                      is_finalized: true
                    }
                  }
                  return updated
                })
                
                const currentIndex = climbers.findIndex(c => c.id === selectedClimber.id)
                if (currentIndex < climbers.length - 1) {
                  // Move to next climber immediately for better UX
                  const nextClimber = climbers[currentIndex + 1]
                  setSelectedClimber(nextClimber)
                  // Only fetch if score not in cache
                  if (!climberScores[nextClimber.id]) {
                    fetchClimberScoresForRoute()
                  }
                } else {
                  // All climbers done, close modal and reset
                  setShowScoreModal(false)
                  setSelectedClimber(null)
                  setSelectedBoulderRoute(null)
                  setClimberScores({})
                  
                  // Show completion message
                  Swal.fire({
                    icon: 'success',
                    title: 'Selesai!',
                    text: `Semua peserta untuk Jalur ${selectedBoulderRoute} sudah selesai dinilai.`,
                    timer: 2000,
                    showConfirmButton: false
                  })
                }
              } else {
                // For other actions (attempt, zone, disqualify), update optimistically
                setClimberScores(prev => {
                  const updated = { ...prev }
                  if (updated[selectedClimber.id]) {
                    const currentScore = updated[selectedClimber.id]
                    if (action === 'attempt') {
                      updated[selectedClimber.id] = {
                        ...currentScore,
                        attempts: (currentScore.attempts || 0) + 1
                      }
                    } else if (action === 'zone') {
                      updated[selectedClimber.id] = {
                        ...currentScore,
                        reached_zone: true,
                        zone_attempt: currentScore.attempts || 1
                      }
                    } else if (action === 'top') {
                      updated[selectedClimber.id] = {
                        ...currentScore,
                        reached_top: true,
                        reached_zone: true,
                        top_attempt: currentScore.attempts || 1,
                        zone_attempt: currentScore.zone_attempt || currentScore.attempts || 1,
                        is_finalized: true
                      }
                    } else if (action === 'disqualify') {
                      updated[selectedClimber.id] = {
                        ...currentScore,
                        is_disqualified: true
                      }
                    }
                  }
                  return updated
                })
                // NO NEED to fetch - socket.io broadcasts update
                // fetchClimberScoresForRoute() // REMOVED - using socket.io instead
              }
            } else {
              // Only fetch climbers for speed competitions
              if (selectedCompetition.type === 'speed') {
                fetchClimbers(selectedCompetition.id, selectedCompetition.type)
              }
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

