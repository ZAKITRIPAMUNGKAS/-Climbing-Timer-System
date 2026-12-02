import { useState, useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { io } from '../utils/realtimeSocket'
import OverlayLayout from '../components/OverlayLayout'
import { BroadcastPlate, SoloRayaFullLeaderboardCard } from '../components/BroadcastThemeKit'

/**
 * BoulderLeaderboardOverlay Component - Full Leaderboard for OBS
 *
 * Displays the complete boulder leaderboard in the Solo Raya 2026 Cobalt broadcast layout:
 * - Chamfered Cobalt Royal Blue header with championship logos + trophy
 * - Clean white 2-column standings with Boulder top/zone progress boxes
 * - Mountain ridge silhouette footer & real-time Socket.IO updates
 */
function BoulderLeaderboardOverlay() {
  const [searchParams] = useSearchParams()
  const competitionId = searchParams.get('competition')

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
    socketRef.current.on('score-updated', (data) => {
      if (data.competition_id === parseInt(competitionId)) {
        fetchLeaderboard(competitionId)
      }
    })

    // Fetch initial data
    fetchCompetition(competitionId)
    fetchLeaderboard(competitionId)

    // Cleanup
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect()
      }
    }
  }, [competitionId])

  const fetchCompetition = async (compId) => {
    try {
      const response = await fetch(`/api/competitions/${compId}`)
      if (response.ok) {
        const data = await response.json()
        setCompetition(data)
      }
    } catch (error) {
      console.error('Error fetching competition:', error)
    }
  }

  const fetchLeaderboard = async (compId) => {
    try {
      const response = await fetch(`/api/competitions/${compId}/leaderboard`)
      if (response.ok) {
        const data = await response.json()
        setLeaderboard(data)
        setLoading(false)
      }
    } catch (error) {
      console.error('Error fetching leaderboard:', error)
      setLoading(false)
    }
  }

  const subtitleText = branding
    ? `${branding.kicker || 'Sirkuit'} ${branding.eventTitle || 'Panjat Tebing'} ${branding.eventSubtitle || 'Solo Raya 2026'}`
    : competition?.name || 'Sirkuit Panjat Tebing Solo Raya 2026'

  if (loading) {
    return (
      <OverlayLayout>
        <div className="fixed broadcast-safe flex items-center justify-center">
          <SoloRayaFullLeaderboardCard
            category="boulder"
            title={`BOULDER ${(competition?.round || 'FINAL').toUpperCase()}`}
            subtitle={subtitleText}
            list={[]}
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
          category="boulder"
          title={`BOULDER ${(competition.round || 'FINAL').toUpperCase()}`}
          subtitle={subtitleText}
          list={leaderboard}
          headerLogos={branding?.headerLogos || ['/logo.jpeg']}
        />
      </div>
    </OverlayLayout>
  )
}

export default BoulderLeaderboardOverlay

