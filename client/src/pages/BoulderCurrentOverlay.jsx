import { useState, useEffect, useRef, useCallback } from 'react'
import { useSearchParams, useLocation } from 'react-router-dom'
import { io } from '../utils/realtimeSocket'
import OverlayLayout from '../components/OverlayLayout'
import { BroadcastPlate, broadcastPosition, boulderAttempts, SoloRayaBoulderLowerThird } from '../components/BroadcastThemeKit'

/**
 * BoulderCurrentOverlay Component - Climber Card by Search/ID/Route
 * 
 * Displays a compact card showing the climber based on:
 * - climber/climberId parameter (direct ID)
 * - route parameter (finds next unjudged climber for that route)
 * - search parameter (name or bib - backward compatibility)
 * 
 * Shows: Name, Team, and Current Score (Top/Zone)
 * Updates score in real-time when judge inputs "Zone" or "Top"
 */
function BoulderCurrentOverlay() {
  // Get search params - use location.search as fallback
  let searchParams
  let location
  
  try {
    location = useLocation()
    const [params] = useSearchParams()
    searchParams = params
  } catch (error) {
    console.error('[OVERLAY] Router context not available, using window.location:', error)
    // Fallback: parse from window.location if Router context not available
    location = { search: window.location.search }
    const urlParams = new URLSearchParams(window.location.search)
    searchParams = {
      get: (key) => urlParams.get(key)
    }
  }
  
  // Helper function to get params safely
  const getParam = (key) => {
    if (searchParams && typeof searchParams.get === 'function') {
      const value = searchParams.get(key)
      if (value) return value
    }
    // Fallback to location.search
    if (location && location.search) {
      return new URLSearchParams(location.search).get(key)
    }
    // Final fallback to window.location
    return new URLSearchParams(window.location.search).get(key)
  }
  
  const competitionId = getParam('competition')
  const climberId = getParam('climber') || getParam('climberId') // Direct climber ID
  const routeNumber = getParam('route') // Route number to find active climber
  const searchQuery = getParam('search') // Search by name or bib (backward compatibility)
  const position = getParam('position') || 'bottom-left' // 'bottom-left' or 'top-left'
  
  const [currentClimber, setCurrentClimber] = useState(null)
  const [totalScore, setTotalScore] = useState(0)
  const [climberStats, setClimberStats] = useState({ totalTops: 0, totalZones: 0, totalAttempts: 0, routeScore: null })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null) // 'not_found', 'wrong_type', 'no_climbers', 'no_search', 'no_route'
  const socketRef = useRef(null)

  // Fetch total score for climber + route/total summary
  const fetchTotalScore = useCallback(async (compId, targetClimberId) => {
    try {
      const response = await fetch(`/api/competitions/${compId}/leaderboard`)
      if (response.ok) {
        const leaderboard = await response.json()
        const climberData = leaderboard.find(c => c.id === targetClimberId)
        if (climberData) {
          setTotalScore(climberData.totalScore || 0)
          const scores = Array.isArray(climberData.scores) ? climberData.scores : []
          const totalTops = scores.filter(s => s.isTop === true || s.isTop === 1).length
          const totalZones = scores.filter(s => s.isZone === true || s.isZone === 1 || s.isTop === true || s.isTop === 1).length
          const totalAttempts = scores.reduce((sum, score) => sum + boulderAttempts(score), 0)
          const rIdx = routeNumber ? parseInt(routeNumber, 10) - 1 : -1
          const routeScore = rIdx >= 0 && scores[rIdx] ? scores[rIdx] : null
          setClimberStats({ totalTops, totalZones, totalAttempts, routeScore })
        }
      }
    } catch (error) {
      console.error('[OVERLAY] Error fetching total score:', error)
    }
  }, [routeNumber])

  // Fetch climber by direct ID
  const fetchClimberById = useCallback(async (compId, cId) => {
    try {
      console.log('[OVERLAY] Fetching climber by ID for competition:', compId, 'climberId:', cId)
      setError(null)
      setLoading(true)
      
      // First, check if competition exists
      const competitionResponse = await fetch(`/api/competitions/${compId}`)
      if (!competitionResponse.ok) {
        const speedResponse = await fetch(`/api/speed-competitions/${compId}`)
        if (speedResponse.ok) {
          console.error('[OVERLAY] ❌ Competition ID', compId, 'is a Speed competition, not Boulder!')
          setError('wrong_type')
          setLoading(false)
          return
        } else {
          console.error('[OVERLAY] ❌ Competition not found (ID:', compId, ')')
          setError('not_found')
          setLoading(false)
          return
        }
      }
      
      // Fetch climbers and find by ID
      const climbersResponse = await fetch(`/api/competitions/${compId}/climbers`)
      if (climbersResponse.ok) {
        const climbers = await climbersResponse.json()
        const activeClimber = climbers.find(c => c.id === parseInt(cId))
        
        if (!activeClimber) {
          console.warn('[OVERLAY] ⚠️ No climber found with ID:', cId)
          setError('no_climbers')
          setLoading(false)
          return
        }
        
        console.log('[OVERLAY] ✅ Found climber by ID:', activeClimber.name, 'ID:', activeClimber.id)
        setCurrentClimber(activeClimber)
        setError(null)
        fetchTotalScore(compId, activeClimber.id)
        setLoading(false)
      } else {
        console.error('[OVERLAY] ❌ Failed to fetch climbers:', climbersResponse.status)
        setError('not_found')
        setLoading(false)
      }
    } catch (error) {
      console.error('[OVERLAY] ❌ Error fetching climber by ID:', error)
      setError('not_found')
      setLoading(false)
    }
  }, [fetchTotalScore])

  // Fetch climber by route (finds next unjudged climber for that route)
  const fetchClimberByRoute = useCallback(async (compId, routeNum) => {
    try {
      console.log('[OVERLAY] Fetching climber by route for competition:', compId, 'route:', routeNum)
      setError(null)
      setLoading(true)
      
      // First, check if competition exists
      const competitionResponse = await fetch(`/api/competitions/${compId}`)
      if (!competitionResponse.ok) {
        const speedResponse = await fetch(`/api/speed-competitions/${compId}`)
        if (speedResponse.ok) {
          console.error('[OVERLAY] ❌ Competition ID', compId, 'is a Speed competition, not Boulder!')
          setError('wrong_type')
          setLoading(false)
          return
        } else {
          console.error('[OVERLAY] ❌ Competition not found (ID:', compId, ')')
          setError('not_found')
          setLoading(false)
          return
        }
      }
      
      // Fetch climbers
      const climbersResponse = await fetch(`/api/competitions/${compId}/climbers`)
      if (!climbersResponse.ok) {
        console.error('[OVERLAY] ❌ Failed to fetch climbers:', climbersResponse.status)
        setError('not_found')
        setLoading(false)
        return
      }
      
      const climbers = await climbersResponse.json()
      if (!climbers || climbers.length === 0) {
        console.warn('[OVERLAY] ⚠️ No climbers found in competition.')
        setError('no_climbers')
        setLoading(false)
        return
      }
      
      // Fetch scores for all climbers for this route
      const scorePromises = climbers.map(climber =>
        fetch(`/api/competitions/${compId}/climbers/${climber.id}/boulders/${routeNum}`)
          .then(res => res.ok ? res.json() : null)
          .catch(() => null)
      )
      
      const scores = await Promise.all(scorePromises)
      const scoreMap = {}
      scores.forEach((score, index) => {
        if (score) {
          scoreMap[climbers[index].id] = score
        }
      })
      
      // Find next unjudged climber for this route
      let activeClimber = null
      for (const climber of climbers) {
        const score = scoreMap[climber.id]
        if (!score) {
          // No score yet - this is the active climber
          activeClimber = climber
          break
        }
        
        const isFinalized = score.is_finalized === 1 || score.is_finalized === true
        const isDisqualified = score.is_disqualified === 1 || score.is_disqualified === true
        
        if (!isFinalized || (isDisqualified && !isFinalized)) {
          // Not finalized yet - this is the active climber
          activeClimber = climber
          break
        }
      }
      
      if (!activeClimber) {
        console.warn('[OVERLAY] ⚠️ All climbers have been judged for route', routeNum)
        setError('no_route')
        setLoading(false)
        return
      }
      
      console.log('[OVERLAY] ✅ Found active climber for route', routeNum, ':', activeClimber.name, 'ID:', activeClimber.id)
      setCurrentClimber(activeClimber)
      setError(null)
      fetchTotalScore(compId, activeClimber.id)
      setLoading(false)
    } catch (error) {
      console.error('[OVERLAY] ❌ Error fetching climber by route:', error)
      setError('not_found')
      setLoading(false)
    }
  }, [fetchTotalScore])

  // Fetch climber by search parameter (name or bib) - backward compatibility
  const fetchClimberBySearch = useCallback(async (compId, query) => {
    try {
      console.log('[OVERLAY] Fetching climber by search for competition:', compId, 'search:', query)
      setError(null)
      setLoading(true)
      
      if (!query) {
        setError('no_search')
        setLoading(false)
        return
      }
      
      // First, check if competition exists (try boulder first)
      const competitionResponse = await fetch(`/api/competitions/${compId}`)
      if (!competitionResponse.ok) {
        // Try speed competition to give better error message
        const speedResponse = await fetch(`/api/speed-competitions/${compId}`)
        if (speedResponse.ok) {
          console.error('[OVERLAY] ❌ Competition ID', compId, 'is a Speed competition, not Boulder!')
          setError('wrong_type')
          setLoading(false)
          return
        } else {
          console.error('[OVERLAY] ❌ Competition not found (ID:', compId, ')')
          setError('not_found')
          setLoading(false)
          return
        }
      }
      
      // Competition exists, now fetch climbers
      const climbersResponse = await fetch(`/api/competitions/${compId}/climbers`)
      if (climbersResponse.ok) {
        const climbers = await climbersResponse.json()
        console.log('[OVERLAY] Climbers data received:', climbers.length, 'climbers')
        
        if (climbers && climbers.length > 0) {
          // Search by name or bib
          const searchLower = query.toLowerCase().trim()
          const activeClimber = climbers.find(c => 
            c.name.toLowerCase().includes(searchLower) || 
            c.bib_number.toString() === query
          )
          
          if (!activeClimber) {
            console.warn('[OVERLAY] ⚠️ No climber found matching search:', query)
            setError('no_climbers')
            setLoading(false)
            return
          }
          
          console.log('[OVERLAY] ✅ Found climber:', activeClimber.name, 'ID:', activeClimber.id)
          setCurrentClimber(activeClimber)
          setError(null)
          fetchTotalScore(compId, activeClimber.id)
          setLoading(false)
          return
        } else {
          console.warn('[OVERLAY] ⚠️ No climbers found in competition.')
          setError('no_climbers')
        }
      } else {
        console.error('[OVERLAY] ❌ Failed to fetch climbers:', climbersResponse.status)
        setError('not_found')
      }
      
      setLoading(false)
    } catch (error) {
      console.error('[OVERLAY] ❌ Error fetching climber by search:', error)
      setError('not_found')
      setLoading(false)
    }
  }, [fetchTotalScore])

  // Fetch climber when competition or identifier changes
  useEffect(() => {
    if (!competitionId) {
      console.log('[OVERLAY] No competition ID provided')
      setError('not_found')
      setLoading(false)
      return
    }

    // Priority: climberId > route > search
    if (climberId) {
      console.log('[OVERLAY] Fetching climber by ID for competition:', competitionId, 'climberId:', climberId)
      fetchClimberById(competitionId, climberId)
    } else if (routeNumber) {
      console.log('[OVERLAY] Fetching climber by route for competition:', competitionId, 'route:', routeNumber)
      fetchClimberByRoute(competitionId, parseInt(routeNumber))
    } else if (searchQuery) {
      console.log('[OVERLAY] Fetching climber by search for competition:', competitionId, 'search:', searchQuery)
      fetchClimberBySearch(competitionId, searchQuery)
    } else {
      console.log('[OVERLAY] No climber identifier provided (climber, route, or search)')
      setError('no_search')
      setLoading(false)
      return
    }
  }, [competitionId, climberId, routeNumber, searchQuery, fetchClimberById, fetchClimberByRoute, fetchClimberBySearch])

  // Setup socket listener for score updates
  useEffect(() => {
    if (!competitionId || !currentClimber) return

    // Initialize socket connection for real-time score updates
    if (!socketRef.current) {
      socketRef.current = io()
    }

    // Listen for score updates from judge interface
    const handleScoreUpdate = (data) => {
      console.log('[OVERLAY] Score updated event received:', data)
      if (data.competition_id === parseInt(competitionId)) {
        // If using route parameter, check if we need to update to next climber
        if (routeNumber && data.boulder_number === parseInt(routeNumber)) {
          // Score was updated for the route we're tracking
          // If current climber was finalized, fetch next climber
          if (currentClimber && data.climber_id === currentClimber.id && data.is_finalized) {
            console.log('[OVERLAY] Current climber finalized, fetching next climber for route', routeNumber)
            fetchClimberByRoute(competitionId, parseInt(routeNumber))
          } else if (currentClimber && data.climber_id === currentClimber.id) {
            // Just update score for current climber
            fetchTotalScore(competitionId, currentClimber.id)
          }
        } else if (currentClimber && data.climber_id === currentClimber.id) {
          // Update score if it's for the current climber
          console.log('[OVERLAY] Score update matches current climber, updating score...')
          fetchTotalScore(competitionId, currentClimber.id)
        }
      }
    }
    
    socketRef.current.on('score-updated', handleScoreUpdate)

    // Cleanup
    return () => {
      if (socketRef.current) {
        socketRef.current.off('score-updated', handleScoreUpdate)
      }
    }
  }, [competitionId, currentClimber, routeNumber, fetchClimberByRoute, fetchTotalScore])

  // Cleanup socket on unmount
  useEffect(() => {
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect()
        socketRef.current = null
      }
    }
  }, [])

  const positionClasses = broadcastPosition(position, 'bottom-center')
  const showDiagnostics = getParam('preview') === 'true'

  if (loading || !currentClimber) {
    const errors = {
      wrong_type: 'Kompetisi ini bukan Boulder',
      not_found: 'Kompetisi tidak ditemukan',
      no_climbers: 'Belum ada atlet terdaftar',
      no_search: 'Isi parameter climber, route, atau search',
      no_route: `Tidak ada atlet aktif di rute B${routeNumber}`
    }
    const message = loading ? 'Memuat atlet' : errors[error] || (!competitionId ? 'Isi parameter competition' : 'Menunggu atlet')
    return (
      <OverlayLayout>
        {showDiagnostics && (
          <div className={`fixed ${positionClasses}`}>
            <BroadcastPlate className="broadcast-pill">{message}</BroadcastPlate>
          </div>
        )}
      </OverlayLayout>
    )
  }

  return (
    <OverlayLayout>
      <div className={`fixed ${positionClasses} z-50 w-[min(90vw,1160px)]`}>
        <SoloRayaBoulderLowerThird
          climber={{
            ...currentClimber,
            photo: currentClimber.photo
              ? (currentClimber.photo.startsWith('http') ? currentClimber.photo : `${window.location.origin}${currentClimber.photo}`)
              : null
          }}
          score={climberStats.routeScore}
          totalTops={climberStats.totalTops}
          totalZones={climberStats.totalZones}
          totalAttempts={climberStats.totalAttempts}
          totalScore={totalScore}
          routeNumber={routeNumber ? parseInt(routeNumber, 10) : null}
          showRouteBadge={Boolean(routeNumber)}
        />
      </div>
    </OverlayLayout>
  )
}

export default BoulderCurrentOverlay

