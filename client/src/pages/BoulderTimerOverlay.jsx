import { useState, useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { io } from '../utils/realtimeSocket'
import OverlayLayout from '../components/OverlayLayout'
import { broadcastPosition, SoloRayaTimerCard } from '../components/BroadcastThemeKit'

/**
 * BoulderTimerOverlay Component - Live Timer Display for OBS
 *
 * Displays the live boulder timer countdown in the Solo Raya 2026 Cobalt broadcast theme.
 * Connects to /boulder socket namespace to receive real-time timer updates.
 */
function BoulderTimerOverlay() {
  const [searchParams] = useSearchParams()
  const position = searchParams.get('position') || 'top-right' // 'top-right', 'top-left', 'bottom-right', 'bottom-left'

  const [timerState, setTimerState] = useState({
    phase: 'IDLE', // IDLE, CLIMBING, REST
    timeLeft: 0,
    isPaused: false,
    config: {
      climbDuration: 240,
      restDuration: 10,
      warningTime: 60,
      countdownTime: 5
    }
  })

  const socketRef = useRef(null)

  useEffect(() => {
    // Connect to boulder timer namespace
    socketRef.current = io('/boulder')

    // Listen for timer sync events
    socketRef.current.on('sync-time', (data) => {
      setTimerState(prevState => ({
        phase: data.phase,
        timeLeft: data.timeLeft,
        isPaused: data.isPaused,
        config: data.config || prevState.config
      }))
    })

    // Cleanup on unmount
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect()
      }
    }
  }, [])

  return (
    <OverlayLayout>
      <div className={`fixed ${broadcastPosition(position)} z-50`}>
        <SoloRayaTimerCard timerState={timerState} />
      </div>
    </OverlayLayout>
  )
}

export default BoulderTimerOverlay
