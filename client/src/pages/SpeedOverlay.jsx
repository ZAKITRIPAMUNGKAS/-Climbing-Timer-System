import { useState, useEffect, useRef, useMemo } from 'react'
import { io } from '../utils/realtimeSocket'
import OverlayLayout from '../components/OverlayLayout'
import { SoloRayaSpeedLowerThird, formatReactionTime, parseTimeToSeconds, formatSpeedResult, getSpeedWinners } from '../components/BroadcastThemeKit'

/**
 * SpeedOverlay Component - Solo Raya 2026 Cobalt Broadcast Lower Third
 *
 * Horizontal lower third banner overlay for speed climbing:
 * - Left Wing (Climber A) | Center Cobalt Match Badge | Right Wing (Climber B)
 * - Reaction time + live/final time + Emerald "W" winner indicator
 * - Optional previous time pill during COUNTDOWN / ARMED
 */
function SpeedOverlay() {
  const [raceState, setRaceState] = useState(null)
  const [competition, setCompetition] = useState(null)
  const competitionRef = useRef(null)
  const [climbers, setClimbers] = useState([]) // Store climbers data for team lookup
  const [previousTimeA, setPreviousTimeA] = useState(null)
  const [previousTimeB, setPreviousTimeB] = useState(null)
  const socketRef = useRef(null)

  useEffect(() => {
    competitionRef.current = competition
  }, [competition])

  useEffect(() => {
    // Initialize socket connection
    socketRef.current = io()

    // Listen for race state updates
    socketRef.current.on('race-state', (state) => {
      console.log('[SPEED OVERLAY] Race state updated:', state)
      setRaceState(state)

      const activeCompId = competitionRef.current?.id
      // Fetch previous time when in countdown/armed and athleteId is available
      if ((state.matchStatus === 'COUNTDOWN' || state.matchStatus === 'ARMED') && activeCompId) {
        if (state.laneA?.athleteId) {
          fetchPreviousTime('A', state.laneA.athleteId, activeCompId)
        }
        if (state.laneB?.athleteId) {
          fetchPreviousTime('B', state.laneB.athleteId, activeCompId)
        }
      }

      // Clear previous time when match status changes away from countdown
      if (state.matchStatus !== 'COUNTDOWN' && state.matchStatus !== 'ARMED') {
        setPreviousTimeA(null)
        setPreviousTimeB(null)
      }
    })

    // Listen for competition updates
    socketRef.current.on('speed-competition-updated', (data) => {
      console.log('[SPEED OVERLAY] Competition updated event received:', data)
      const urlParams = new URLSearchParams(window.location.search)
      const competitionId = urlParams.get('competition')
      if (competitionId && data.competition_id === parseInt(competitionId)) {
        console.log('[SPEED OVERLAY] Re-fetching competition due to update event')
        fetchCompetition(competitionId)
      }
    })

    // Fetch competition data from URL params or try to get active competition
    const urlParams = new URLSearchParams(window.location.search)
    const competitionId = urlParams.get('competition')
    
    if (competitionId) {
      console.log('[SPEED OVERLAY] Initial load with competition ID:', competitionId)
      fetchCompetition(competitionId)
      fetchClimbers(competitionId)
    } else {
      // Try to get active speed competition
      console.log('[SPEED OVERLAY] No competition ID in URL, fetching active competition')
      fetchActiveCompetition()
    }

    // Cleanup on unmount
    return () => {
      if (socketRef.current) {
        socketRef.current.off('speed-competition-updated')
        socketRef.current.disconnect()
      }
    }
  }, [])

  const fetchCompetition = async (competitionId) => {
    try {
      console.log('[SPEED OVERLAY] Fetching competition:', competitionId)
      const response = await fetch(`/api/speed-competitions/${competitionId}`)
      if (response.ok) {
        const data = await response.json()
        console.log('[SPEED OVERLAY] Competition loaded:', data.name, 'Status:', data.status)
        setCompetition(data)
      } else {
        console.error('[SPEED OVERLAY] Failed to fetch competition:', response.status)
      }
    } catch (error) {
      console.error('[SPEED OVERLAY] Error fetching competition:', error)
    }
  }

  const fetchActiveCompetition = async () => {
    try {
      console.log('[SPEED OVERLAY] Fetching active competition...')
      const response = await fetch('/api/speed-competitions/active')
      if (response.ok) {
        const data = await response.json()
        console.log('[SPEED OVERLAY] Active competition loaded:', data.name, 'ID:', data.id)
        setCompetition(data)
        if (data.id) {
          fetchClimbers(data.id)
        }
      } else {
        console.error('[SPEED OVERLAY] Failed to fetch active competition:', response.status)
      }
    } catch (error) {
      console.error('[SPEED OVERLAY] Error fetching active competition:', error)
    }
  }

  const fetchClimbers = async (competitionId) => {
    try {
      console.log('[SPEED OVERLAY] Fetching climbers for competition:', competitionId)
      const response = await fetch(`/api/speed-competitions/${competitionId}/climbers`)
      if (response.ok) {
        const data = await response.json()
        console.log('[SPEED OVERLAY] Loaded climbers:', data.length, 'climbers')
        setClimbers(data)
      } else {
        console.error('[SPEED OVERLAY] Failed to fetch climbers:', response.status)
      }
    } catch (error) {
      console.error('[SPEED OVERLAY] Error fetching climbers:', error)
    }
  }

  const fetchPreviousTime = async (lane, athleteId, competitionId) => {
    if (!competitionId || !athleteId) return
    
    try {
      console.log('[SPEED OVERLAY] Fetching previous time for lane', lane, 'athlete', athleteId)
      
      // Try to get from qualification first
      const qualResponse = await fetch(`/api/speed-competitions/${competitionId}/qualification`)
      if (qualResponse.ok) {
        const qualScores = await qualResponse.json()
        const climberScore = qualScores.find(s => s.climber_id === athleteId)
        
        if (climberScore) {
          // Get the best time from lane A or B based on lane
          let bestTime = null
          if (lane === 'A' && climberScore.lane_a_time && climberScore.lane_a_status === 'VALID') {
            bestTime = climberScore.lane_a_time
          } else if (lane === 'B' && climberScore.lane_b_time && climberScore.lane_b_status === 'VALID') {
            bestTime = climberScore.lane_b_time
          }
          
          if (bestTime) {
            const formatTime = (seconds) => {
              const mins = Math.floor(seconds / 60)
              const secs = seconds % 60
              const wholeSecs = Math.floor(secs)
              const ms = Math.floor((secs - wholeSecs) * 1000)
              return `${String(mins).padStart(2, '0')}:${String(wholeSecs).padStart(2, '0')}.${String(ms).padStart(3, '0')}`
            }
            
            if (lane === 'A') {
              setPreviousTimeA(formatTime(bestTime))
            } else {
              setPreviousTimeB(formatTime(bestTime))
            }
            console.log('[SPEED OVERLAY] Found previous time from qualification:', formatTime(bestTime))
            return
          }
        }
      }
      
      // If not found in qualification, try finals matches
      const finalsResponse = await fetch(`/api/speed-competitions/${competitionId}/finals`)
      if (finalsResponse.ok) {
        const finalsMatches = await finalsResponse.json()
        
        // Find the best time from previous runs in finals
        let bestTime = null
        for (const match of finalsMatches) {
          if (match.climber_a_id === athleteId) {
            // Check run1 (Lane A) and run2 (Lane B)
            if (lane === 'A' && match.climber_a_run1_time && match.climber_a_run1_status === 'VALID') {
              const time = parseFloat(match.climber_a_run1_time)
              if (!bestTime || time < bestTime) {
                bestTime = time
              }
            } else if (lane === 'B' && match.climber_a_run2_time && match.climber_a_run2_status === 'VALID') {
              const time = parseFloat(match.climber_a_run2_time)
              if (!bestTime || time < bestTime) {
                bestTime = time
              }
            }
          } else if (match.climber_b_id === athleteId) {
            // Check run1 (Lane B) and run2 (Lane A)
            if (lane === 'B' && match.climber_b_run1_time && match.climber_b_run1_status === 'VALID') {
              const time = parseFloat(match.climber_b_run1_time)
              if (!bestTime || time < bestTime) {
                bestTime = time
              }
            } else if (lane === 'A' && match.climber_b_run2_time && match.climber_b_run2_status === 'VALID') {
              const time = parseFloat(match.climber_b_run2_time)
              if (!bestTime || time < bestTime) {
                bestTime = time
              }
            }
          }
        }
        
        if (bestTime) {
          const formatTime = (seconds) => {
            const mins = Math.floor(seconds / 60)
            const secs = seconds % 60
            const wholeSecs = Math.floor(secs)
            const ms = Math.floor((secs - wholeSecs) * 1000)
            return `${String(mins).padStart(2, '0')}:${String(wholeSecs).padStart(2, '0')}.${String(ms).padStart(3, '0')}`
          }
          
          if (lane === 'A') {
            setPreviousTimeA(formatTime(bestTime))
          } else {
            setPreviousTimeB(formatTime(bestTime))
          }
          console.log('[SPEED OVERLAY] Found previous time from finals:', formatTime(bestTime))
        }
      }
    } catch (error) {
      console.error('[SPEED OVERLAY] Error fetching previous time:', error)
    }
  }

  // Extract clean name (without team in parentheses) - Helper function
  const extractName = (athleteName) => {
    if (!athleteName) return ''
    return athleteName.replace(/\s*\([^)]+\)\s*$/, '').toUpperCase().trim()
  }

  // Get team from climbers list by matching name
  const getTeamFromClimbers = (athleteName) => {
    if (!athleteName || !climbers.length) {
      console.log('[SPEED OVERLAY] Cannot get team - no athleteName or climbers:', { athleteName, climbersCount: climbers.length })
      return null
    }
    
    console.log('[SPEED OVERLAY] Looking for team for:', athleteName, 'in', climbers.length, 'climbers')
    
    // Try exact match first (case insensitive)
    const exactMatch = climbers.find(c => {
      const cName = c.name?.toUpperCase().trim()
      const aName = athleteName.toUpperCase().trim()
      return cName === aName
    })
    if (exactMatch) {
      console.log('[SPEED OVERLAY] Found exact match:', exactMatch.name, 'Team:', exactMatch.team)
      return exactMatch.team || null
    }
    
    // Try partial match (in case name has team in parentheses)
    const cleanName = extractName(athleteName)
    if (cleanName) {
      const partialMatch = climbers.find(c => {
        const climberName = c.name?.toUpperCase().trim() || ''
        return climberName === cleanName || 
               climberName.includes(cleanName) || 
               cleanName.includes(climberName) ||
               climberName.replace(/\s+/g, ' ') === cleanName.replace(/\s+/g, ' ')
      })
      if (partialMatch) {
        console.log('[SPEED OVERLAY] Found partial match:', partialMatch.name, 'Team:', partialMatch.team)
        return partialMatch.team || null
      }
    }
    
    console.log('[SPEED OVERLAY] No team found for:', athleteName)
    return null
  }

  const [isAWinner, isBWinner] = getSpeedWinners(raceState)

  // Calculate reaction time (time from global start to lane start)
  const getReactionTime = (lane) => {
    if (!raceState?.globalStartTime || !raceState?.[lane]?.startTime) return 0
    const reaction = (raceState[lane].startTime - raceState.globalStartTime) / 1000
    return reaction > 0 ? reaction : 0
  }

  // Extract team from athlete name if in format "Name (Team)"
  const extractTeam = (athleteName) => {
    if (!athleteName) return null
    const match = athleteName.match(/\(([^)]+)\)/)
    return match ? match[1] : null
  }


  // Get climber data - use useMemo to recalculate when dependencies change
  const athleteNameA = raceState?.laneA?.athleteName || raceState?.laneA?.name || ''
  const athleteNameB = raceState?.laneB?.athleteName || raceState?.laneB?.name || ''
  
  // Re-fetch climbers when race state has athlete names but climbers data is missing
  useEffect(() => {
    if ((athleteNameA || athleteNameB) && climbers.length === 0) {
      const urlParams = new URLSearchParams(window.location.search)
      const competitionId = urlParams.get('competition')
      if (competitionId) {
        console.log('[SPEED OVERLAY] Re-fetching climbers due to athlete names in race state')
        fetchClimbers(competitionId)
      } else if (competition?.id) {
        console.log('[SPEED OVERLAY] Re-fetching climbers using competition ID from state')
        fetchClimbers(competition.id)
      }
    }
  }, [athleteNameA, athleteNameB, climbers.length, competition?.id])
  
  // Debug logging
  useEffect(() => {
    console.log('[SPEED OVERLAY] Current state:', {
      hasRaceState: !!raceState,
      athleteNameA,
      athleteNameB,
      hasCompetition: !!competition,
      competitionName: competition?.name,
      competitionId: competition?.id,
      climbersCount: climbers.length,
      laneATeam: raceState?.laneA?.team,
      laneBTeam: raceState?.laneB?.team
    })
  }, [raceState, athleteNameA, athleteNameB, competition, climbers])
  
  // Try multiple sources for team: from parentheses, from raceState, or from climbers database
  // Recalculate when climbers data changes
  const teamA = useMemo(() => {
    const fromParentheses = extractTeam(athleteNameA)
    const fromRaceState = raceState?.laneA?.team
    
    // Lookup from database
    let fromDatabase = null
    if (athleteNameA && climbers.length > 0) {
      // Try exact match first (case insensitive, trimmed)
      const exactMatch = climbers.find(c => {
        const cName = c.name?.toUpperCase().trim()
        const aName = athleteNameA.toUpperCase().trim()
        return cName === aName
      })
      if (exactMatch?.team) {
        fromDatabase = exactMatch.team
        console.log('[SPEED OVERLAY] Found exact match for Team A:', exactMatch.name, '->', exactMatch.team)
      } else {
        // Try partial match (remove team from parentheses first)
        const cleanName = extractName(athleteNameA)
        if (cleanName) {
          const partialMatch = climbers.find(c => {
            const climberName = c.name?.toUpperCase().trim() || ''
            const cleanClimberName = extractName(c.name || '')?.toUpperCase().trim() || ''
            return climberName === cleanName || 
                   cleanClimberName === cleanName ||
                   climberName.includes(cleanName) || 
                   cleanName.includes(climberName) ||
                   cleanClimberName.includes(cleanName) ||
                   cleanName.includes(cleanClimberName)
          })
          if (partialMatch?.team) {
            fromDatabase = partialMatch.team
            console.log('[SPEED OVERLAY] Found partial match for Team A:', partialMatch.name, '->', partialMatch.team)
          } else {
            console.log('[SPEED OVERLAY] No match found for Team A. Athlete name:', athleteNameA, 'Available climbers:', climbers.map(c => c.name))
          }
        }
      }
    }
    
    const result = fromParentheses || fromRaceState || fromDatabase || null
    console.log('[SPEED OVERLAY] Team A lookup:', { athleteNameA, fromParentheses, fromRaceState, fromDatabase, result })
    return result
  }, [athleteNameA, raceState?.laneA?.team, climbers])
  
  const teamB = useMemo(() => {
    const fromParentheses = extractTeam(athleteNameB)
    const fromRaceState = raceState?.laneB?.team
    
    // Lookup from database
    let fromDatabase = null
    if (athleteNameB && climbers.length > 0) {
      // Try exact match first (case insensitive, trimmed)
      const exactMatch = climbers.find(c => {
        const cName = c.name?.toUpperCase().trim()
        const aName = athleteNameB.toUpperCase().trim()
        return cName === aName
      })
      if (exactMatch?.team) {
        fromDatabase = exactMatch.team
        console.log('[SPEED OVERLAY] Found exact match for Team B:', exactMatch.name, '->', exactMatch.team)
      } else {
        // Try partial match (remove team from parentheses first)
        const cleanName = extractName(athleteNameB)
        if (cleanName) {
          const partialMatch = climbers.find(c => {
            const climberName = c.name?.toUpperCase().trim() || ''
            const cleanClimberName = extractName(c.name || '')?.toUpperCase().trim() || ''
            return climberName === cleanName || 
                   cleanClimberName === cleanName ||
                   climberName.includes(cleanName) || 
                   cleanName.includes(climberName) ||
                   cleanClimberName.includes(cleanName) ||
                   cleanName.includes(cleanClimberName)
          })
          if (partialMatch?.team) {
            fromDatabase = partialMatch.team
            console.log('[SPEED OVERLAY] Found partial match for Team B:', partialMatch.name, '->', partialMatch.team)
          } else {
            console.log('[SPEED OVERLAY] No match found for Team B. Athlete name:', athleteNameB, 'Available climbers:', climbers.map(c => c.name))
          }
        }
      }
  }

    const result = fromParentheses || fromRaceState || fromDatabase || null
    console.log('[SPEED OVERLAY] Team B lookup:', { athleteNameB, fromParentheses, fromRaceState, fromDatabase, result })
    return result
  }, [athleteNameB, raceState?.laneB?.team, climbers])

  const climberA = {
    name: extractName(athleteNameA),
    team: teamA,
    reactionTime: getReactionTime('laneA'),
    finalTime: parseTimeToSeconds(raceState?.laneA?.finalDuration),
    status: raceState?.laneA?.status,
    isWinner: isAWinner,
    previousTime: previousTimeA
  }

  const climberB = {
    name: extractName(athleteNameB),
    team: teamB,
    reactionTime: getReactionTime('laneB'),
    finalTime: parseTimeToSeconds(raceState?.laneB?.finalDuration),
    status: raceState?.laneB?.status,
    isWinner: isBWinner,
    previousTime: previousTimeB
  }

  // Re-fetch competition periodically to ensure data is up-to-date
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search)
    const competitionId = urlParams.get('competition')
    
    if (competitionId) {
      // Re-fetch competition every 5 seconds to ensure data is up-to-date
      const interval = setInterval(() => {
        console.log('[SPEED OVERLAY] Re-fetching competition data...')
        fetchCompetition(competitionId)
      }, 5000)
      
      return () => clearInterval(interval)
    } else {
      // Re-fetch active competition every 5 seconds
      const interval = setInterval(() => {
        console.log('[SPEED OVERLAY] Re-fetching active competition data...')
        fetchActiveCompetition()
      }, 5000)
      
      return () => clearInterval(interval)
    }
  }, [])

  // Match info from competition data
  const matchInfo = useMemo(() => {
    if (!competition || !competition.name) {
      console.log('[SPEED OVERLAY] No competition data, using defaults')
      // Try to get competition ID from URL and fetch again
      const urlParams = new URLSearchParams(window.location.search)
      const competitionId = urlParams.get('competition')
      if (competitionId) {
        console.log('[SPEED OVERLAY] Competition missing, re-fetching...')
        // Use setTimeout to avoid calling during render
        setTimeout(() => {
          fetchCompetition(competitionId)
        }, 100)
      }
      return {
        category: "SPEED CLIMBING",
        round: "QUALIFICATION"
      }
    }

    // Determine category from competition name or default
    const category = competition.name?.toUpperCase().trim() || "SPEED CLIMBING"
    
    // Determine round from competition status
    let round = "QUALIFICATION"
    if (competition.status === 'finals') {
      round = "FINAL"
    } else if (competition.status === 'finished') {
      round = "FINAL"
    }

    console.log('[SPEED OVERLAY] Match info:', { category, round, competitionName: competition.name, status: competition.status })
    return {
      category: category,
      round: round
    }
  }, [competition])

  // Show previous time during countdown
  const showPreviousTime = raceState?.matchStatus === 'COUNTDOWN' || raceState?.matchStatus === 'ARMED'

  const lanePresentation = (climber) => {
    const previousSeconds = parseTimeToSeconds(climber.previousTime)
    return {
      ...climber,
      reactionFormatted: formatReactionTime(climber.reactionTime),
      result: formatSpeedResult(climber.finalTime, climber.status),
      previousFormatted: showPreviousTime && !climber.finalTime && previousSeconds > 0
        ? formatSpeedResult(previousSeconds)
        : null
    }
  }

  return (
    <OverlayLayout>
      <div className="fixed broadcast-bottom broadcast-left broadcast-right z-50 mx-auto max-w-7xl">
        <SoloRayaSpeedLowerThird
          climberA={lanePresentation(climberA)}
          climberB={lanePresentation(climberB)}
          categoryLabel={matchInfo.category}
          roundLabel={matchInfo.round}
        />
      </div>
    </OverlayLayout>
  )
}

export default SpeedOverlay
