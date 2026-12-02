import { useState, useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { io } from '../utils/realtimeSocket'
import OverlayLayout from '../components/OverlayLayout'
import { BroadcastPlate, SoloRayaFullLeaderboardCard } from '../components/BroadcastThemeKit'

/**
 * SpeedLeaderboardOverlay Component - Full Leaderboard for OBS
 *
 * Displays the complete speed leaderboard in the Solo Raya 2026 Cobalt broadcast layout:
 * - Chamfered Cobalt Royal Blue header with championship logos + trophy
 * - Qualification standings or Finals bracket matches
 * - Mountain ridge silhouette footer & real-time Socket.IO updates
 */
function SpeedLeaderboardOverlay() {
  const [searchParams] = useSearchParams()
  const competitionId = searchParams.get('competition')
  const round = searchParams.get('round') || 'qualification' // 'qualification' or 'finals'

  const [competition, setCompetition] = useState(null)
  const [leaderboard, setLeaderboard] = useState([])
  const [branding, setBranding] = useState(null)
  const [loading, setLoading] = useState(true)
  const socketRef = useRef(null)

  useEffect(() => {
    fetch('/api/broadcast/state')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.branding) setBranding(data.branding)
      })
      .catch(() => {})

    // Initialize socket connection
    socketRef.current = io()

    socketRef.current.on('broadcast-state', (state) => {
      if (state?.branding) setBranding(state.branding)
    })

    if (!competitionId) {
      setLoading(false)
      return () => {
        socketRef.current?.disconnect()
      }
    }

    // Listen for score updates
    socketRef.current.on('speed-qualification-updated', (data) => {
      if (data.speed_competition_id === parseInt(competitionId) && round === 'qualification') {
        fetchLeaderboard(competitionId, round)
      }
    })

    socketRef.current.on('speed-finals-updated', (data) => {
      if (data.speed_competition_id === parseInt(competitionId) && round === 'finals') {
        fetchLeaderboard(competitionId, round)
      }
    })

    // Fetch initial data
    fetchCompetition(competitionId)
    fetchLeaderboard(competitionId, round)

    // Cleanup
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect()
      }
    }
  }, [competitionId, round])

  const fetchCompetition = async (compId) => {
    try {
      const response = await fetch(`/api/speed-competitions/${compId}`)
      if (response.ok) {
        const data = await response.json()
        setCompetition(data)
      }
    } catch (error) {
      console.error('Error fetching competition:', error)
    }
  }

  const fetchLeaderboard = async (compId, roundType) => {
    try {
      if (roundType === 'qualification') {
        const response = await fetch(`/api/speed-competitions/${compId}/qualification`)
        if (response.ok) {
          const data = await response.json()
          // Sort by rank (null ranks at the end)
          const sorted = data.sort((a, b) => {
            if (a.rank === null && b.rank === null) return 0
            if (a.rank === null) return 1
            if (b.rank === null) return -1
            return a.rank - b.rank
          })
          setLeaderboard(sorted)
          setLoading(false)
        }
      } else {
        // For finals, we show matches in bracket order
        const response = await fetch(`/api/speed-competitions/${compId}/finals`)
        if (response.ok) {
          const data = await response.json()
          setLeaderboard(data)
          setLoading(false)
        }
      }
    } catch (error) {
      console.error('Error fetching leaderboard:', error)
      setLoading(false)
    }
  }

  const roundLabel = round === 'qualification' ? 'QUALIFICATION' : 'FINAL'
  const subtitleText = branding
    ? `${branding.kicker || 'Sirkuit'} ${branding.eventTitle || 'Panjat Tebing'} ${branding.eventSubtitle || 'Solo Raya 2026'}`
    : competition?.name || 'Sirkuit Panjat Tebing Solo Raya 2026'

  if (loading) {
    return (
      <OverlayLayout>
        <div className="fixed broadcast-safe flex items-center justify-center">
          <SoloRayaFullLeaderboardCard
            category="speed"
            title={`SPEED ${roundLabel}`}
            subtitle={subtitleText}
            list={[]}
            speedRound={round}
            headerLogos={branding?.headerLogos || ['/logo.jpeg']}
            isLoading={true}
          />
        </div>
      </OverlayLayout>
    )
  }

  if (!competition || leaderboard.length === 0) {
    return (
      <OverlayLayout>
        <div className="fixed broadcast-safe flex items-center justify-center">
          <BroadcastPlate className="broadcast-pill">Menunggu hasil</BroadcastPlate>
        </div>
      </OverlayLayout>
    )
  }

  return (
    <OverlayLayout>
      <div className="fixed broadcast-safe flex items-center justify-center">
        <SoloRayaFullLeaderboardCard
          category="speed"
          title={`SPEED ${roundLabel}`}
          subtitle={subtitleText}
          list={leaderboard}
          speedRound={round}
          headerLogos={branding?.headerLogos || ['/logo.jpeg']}
        />
      </div>
    </OverlayLayout>
  )
}

export default SpeedLeaderboardOverlay
