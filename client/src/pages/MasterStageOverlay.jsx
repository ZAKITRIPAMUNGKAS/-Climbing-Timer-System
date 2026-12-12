import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { io } from '../utils/realtimeSocket'
import { resolveCameraSources } from '../utils/broadcastStudio'
import { AnimatePresence, motion, MotionConfig } from 'framer-motion'
import { RotateCcw, Star, Radio } from 'lucide-react'
import OverlayLayout from '../components/OverlayLayout'
import { resolveStingerTiming } from '../lib/broadcastMotion'
import { BroadcastBgmPlayer, getTrackMeta } from '../lib/broadcastAudio'
import { BroadcastCameraFeed } from '../components/broadcast-stage/BroadcastCameraFeed'
import {
  COBALT,
  RIBBON_PALETTE,
  RIBBON_CLIPS,
  RibbonSlashes,
  getSpeedWinners,
  formatSpeedResult,
  formatReactionTime,
  BroadcastPlate,
  broadcastPosition,
  broadcastCategoryTitle,
  normalizeRoundLabel,
  boulderAttempts,
  formatClockTime,
  extractCleanName,
  extractParenTeam,
  TripleSlashAccent,
  ClimbingHoldSvg,
  MountainPeaksSvg,
  ClimberWallSvg,
  CategoryBannerPill,
  RoundBadgePill,
  StatusModePill,
  RoundPhasePill,
  ChampionshipHeaderBar,
  ChampionshipCornerBug,
  SoloRayaBoulderLowerThird,
  SoloRayaSpeedLowerThird,
  AthleteIntroSpotlight,
  SoloRayaTimerCard,
  SoloRayaDockedLeaderboard,
  SoloRayaFullLeaderboardCard,
  StartListOverlayCard,
  PodiumCelebrationCard,
  GeneratedIntroSlate,
  GeneratedSponsorBoard,
  SponsorCornerBug,
  BroadcastTickerBar,
  BroadcastBreakBumper,
  BroadcastStingerOverlay,
  BroadcastSidebarRail,
  SplitSlotStandbySlate
} from '../components/BroadcastThemeKit'

const DEFAULT_STAGE_STATE = {
  activeCategory: 'speed',
  competitionId: null,
  speedRound: 'qualification',
  layoutMode: 'frame-leaderboard',
  splitRoutes: [1, 2, 3, 4],
  boulderFormat: 'rotation-single',
  boulderFocusMode: 'route',
  boulderFocusRoute: 1,
  boulderFocusClimberId: null,
  boulderRotation: {
    roundPhase: 'climbing',
    routeAssignments: { 1: null, 2: null, 3: null, 4: null }
  },
  branding: {
    kicker: 'Sirkuit',
    eventTitle: 'Panjat Tebing',
    eventSubtitle: 'Solo Raya 2026',
    channelName: 'Solo Raya Climbing',
    categoryBanner: '',
    roundBadge: '',
    headerLogos: ['/logo.jpeg']
  },
  layers: {
    headerBar: { visible: true },
    lowerThird: { visible: true },
    athleteIntro: { visible: false },
    timer: { visible: true, position: 'top-right' },
    leaderboard: { visible: false },
    startList: { visible: false, title: 'OFFICIAL START LIST', routeFilter: 0 },
    podium: { visible: false, title: 'OFFICIAL PODIUM', subtitle: 'JUARA KEJUARAAN RESMI' },
    splitHud: { visible: false, maskEmptySlots: true },
    sponsorBug: { visible: true, position: 'top-left', rotationSeconds: 18, pinnedSponsorId: null },
    sponsorShowcase: {
      visible: false,
      mode: 'slate',
      heading: 'DIDUKUNG OLEH SPONSOR & MITRA RESMI',
      subheading: 'Terima kasih atas dukungan penuh bagi panjat tebing Indonesia',
      columns: 3,
      rotateSeconds: 8,
      accent: 'cobalt',
      showQrNote: '',
      autoCycle: true
    },
    introSlate: {
      visible: false,
      theme: 'cobalt-rush',
      eyebrow: 'SIRKUIT PANJAT TEBING',
      headline: 'SOLO RAYA 2026',
      subheadline: 'GRAND FINAL — BOULDER & SPEED CHAMPIONSHIP',
      venue: 'FPTI KARANGANYAR • JAWA TENGAH',
      dateLabel: 'LIVE STREAMING RESMI',
      ctaBadge: 'PERTANDINGAN SEGERA DIMULAI',
      showLogos: true,
      showSponsors: true
    },
    ticker: { visible: false, text: 'SIRKUIT PANJAT TEBING SOLO RAYA 2026 — LIVE STREAMING RESMI', showSponsors: true },
    bumper: { visible: false, title: 'SEGERA DIMULAI', subtitle: 'Sirkuit Panjat Tebing Solo Raya 2026', countdownEndTime: null, showSponsors: true },
    replay: { active: false, mode: 'replay', label: 'REPLAY', sublabel: '', speedLabel: 'SLOW-MO', savedPath: '', clipTimestamp: null, durationSec: 0 },
    bgm: {
      playing: false,
      trackId: 'summit-horizon',
      title: 'Summit Horizon',
      artist: 'FPTI Broadcast Audio',
      volume: 0.35,
      customUrl: '',
      showNowPlaying: true,
      periodicSec: 45,
      announceNonce: 0
    },
    camera: {
      enabled: false,
      deviceId: '',
      deviceLabel: '',
      cam2DeviceId: '',
      cam2Label: '',
      streamUrl: '',
      cam2StreamUrl: '',
      program: 'cam1',
      mirror: false
    }
  },
  stinger: {
    nonce: 0,
    style: 'diagonal-wipe',
    label: 'SIRKUIT PANJAT TEBING SOLO RAYA 2026',
    sublabel: 'LIVE BROADCAST',
    accent: 'cobalt',
    speed: 'normal',
    autoOnLayout: true,
    mode: 'wipe'
  }
}

/**
 * MasterStageOverlay — World-Class Broadcast Graphics Stage (Solo Raya 2026 Cobalt & Crisp White System)
 */

// Single-feed layouts (frame + PiP) open only the Program camera, so a Cam 2
// cut re-opens the device instead of being ignored.
function programCameraProps(camera = {}) {
  const src = resolveCameraSources(camera || {})
  const useCam2 = src.cam2Configured && src.program === 'cam2'
  return useCam2
    ? { deviceId: src.cam2DeviceId, deviceLabel: camera.cam2Label || '', streamUrl: src.cam2StreamUrl, allowDefaultFallback: false }
    : { deviceId: src.cam1DeviceId, deviceLabel: camera.deviceLabel || '', streamUrl: src.cam1StreamUrl }
}

function MasterStageOverlay() {
  const [searchParams] = useSearchParams()
  const isolatedPreview = searchParams.get('pv') === '1'
  const previewMode = isolatedPreview || ['true', '1'].includes(searchParams.get('preview'))
  const lockUrlParams = searchParams.get('lock') === 'true'
  const urlCompetitionId = searchParams.get('competition')
  const urlCategory = searchParams.get('category')

  const [stageState, setStageState] = useState(DEFAULT_STAGE_STATE)
  const [sponsors, setSponsors] = useState([])
  const [competition, setCompetition] = useState(null)
  const [climbers, setClimbers] = useState([])
  const [boulderLeaderboard, setBoulderLeaderboard] = useState([])
  const [boulderRouteScores, setBoulderRouteScores] = useState({})
  const [speedLeaderboard, setSpeedLeaderboard] = useState([])
  const [raceState, setRaceState] = useState(null)
  const [boulderTimer, setBoulderTimer] = useState({
    phase: 'IDLE',
    timeLeft: 0,
    isPaused: false,
    config: { climbDuration: 240, restDuration: 10, warningTime: 60, countdownTime: 5 }
  })
  const [flashEvent, setFlashEvent] = useState(null)
  const [activeStinger, setActiveStinger] = useState(null)
  const [nowPlayingToast, setNowPlayingToast] = useState(null)
  const bgmPlayerRef = useRef(null)
  const nowPlayingTimerRef = useRef(null)
  const lastBgmSignatureRef = useRef('')
  const lastBgmNonceRef = useRef(0)
  const [instantSwap, setInstantSwap] = useState(false)
  const [sceneKey, setSceneKey] = useState(0)
  const [stateReady, setStateReady] = useState(isolatedPreview)
  const [isLoadingData, setIsLoadingData] = useState(true)
  const [stageScale, setStageScale] = useState(() => {
    if (typeof window === 'undefined') return 1
    return Math.min(window.innerWidth / 1920 || 1, window.innerHeight / 1080 || 1)
  })

  useEffect(() => {
    const updateScale = () => {
      setStageScale(Math.min(window.innerWidth / 1920 || 1, window.innerHeight / 1080 || 1))
    }
    updateScale()
    window.addEventListener('resize', updateScale)
    return () => window.removeEventListener('resize', updateScale)
  }, [])

  const lastStingerNonceRef = useRef(0)
  const lastEphemeralStingerRef = useRef('')
  const lastStingerFiredAtRef = useRef(0)
  const seenClientStingerIdsRef = useRef(new Set())
  const prevReplayActiveRef = useRef(false)
  const hasLoadedInitialStateRef = useRef(false)
  const flashTimerRef = useRef(null)
  const stingerTimerRef = useRef(null)
  const pendingSwapTimerRef = useRef(null)
  const replaySwapTimerRef = useRef(null)
  const pendingCommitRef = useRef(null)
  const replayCommitRef = useRef(null)
  const instantSwapRafRef = useRef(null)

  const effectiveCategory = lockUrlParams
    ? urlCategory || stageState.activeCategory || 'speed'
    : stageState.activeCategory || urlCategory || 'speed'
  const effectiveCompetitionId = lockUrlParams
    ? urlCompetitionId || stageState.competitionId
    : stageState.competitionId ?? urlCompetitionId

  const fetchSponsors = useCallback(async () => {
    try {
      const res = await fetch('/api/broadcast/sponsors?active=true')
      if (res.ok) {
        const data = await res.json()
        setSponsors(Array.isArray(data) ? data : [])
      }
    } catch (err) {
      console.error('[STAGE] Error fetching sponsors:', err)
    }
  }, [])

  const fetchCompetitionData = useCallback(async (category, compId, signal) => {
    setIsLoadingData(true)
    try {
      if (category === 'speed') {
        const compUrl = compId ? `/api/speed-competitions/${compId}` : '/api/speed-competitions/active'
        const compRes = await fetch(compUrl, { signal })
        if (!compRes.ok) {
          setCompetition(null)
          return
        }
        const comp = await compRes.json()
        if (signal?.aborted) return
        setCompetition(comp)

        if (comp?.id) {
          const round = stageState.speedRound || (comp.status === 'finals' ? 'finals' : 'qualification')
          const [climbersRes, lbRes] = await Promise.all([
            fetch(`/api/speed-competitions/${comp.id}/climbers`, { signal }),
            fetch(`/api/speed-competitions/${comp.id}/${round}`, { signal })
          ])
          if (signal?.aborted) return
          if (climbersRes.ok) setClimbers(await climbersRes.json())
          if (lbRes.ok) {
            const lbData = await lbRes.json()
            if (round === 'qualification' && Array.isArray(lbData)) {
              lbData.sort((a, b) => {
                if (a.rank === null && b.rank === null) return 0
                if (a.rank === null) return 1
                if (b.rank === null) return -1
                return a.rank - b.rank
              })
            }
            setSpeedLeaderboard(Array.isArray(lbData) ? lbData : [])
          }
        }
      } else {
        const compUrl = compId ? `/api/competitions/${compId}` : '/api/competitions/active'
        const compRes = await fetch(compUrl, { signal })
        if (!compRes.ok) {
          setCompetition(null)
          return
        }
        const comp = await compRes.json()
        if (signal?.aborted) return
        setCompetition(comp)

        if (comp?.id) {
          const [climbersRes, lbRes] = await Promise.all([
            fetch(`/api/competitions/${comp.id}/climbers`, { signal }),
            fetch(`/api/competitions/${comp.id}/leaderboard`, { signal })
          ])
          if (signal?.aborted) return
          const climberList = climbersRes.ok ? await climbersRes.json() : []
          setClimbers(Array.isArray(climberList) ? climberList : [])
          if (lbRes.ok) setBoulderLeaderboard(await lbRes.json())

          if (Array.isArray(climberList) && climberList.length > 0) {
            const totalBoulders = Math.max(1, parseInt(comp.total_boulders, 10) || 4)
            const routesToFetch = Array.from({ length: totalBoulders }, (_, i) => i + 1)
            const climberIds = climberList.map((c) => c.id).join(',')
            const routeMap = {}
            await Promise.all(
              routesToFetch.map(async (routeNum) => {
                try {
                  const res = await fetch(
                    `/api/competitions/${comp.id}/boulders/batch?climberIds=${climberIds}&boulderNumber=${routeNum}`,
                    { signal }
                  )
                  if (res.ok) routeMap[routeNum] = await res.json()
                } catch {
                  // ignore individual route fetch error
                }
              })
            )
            if (!signal?.aborted) setBoulderRouteScores(routeMap)
          }
        }
      }
    } catch (err) {
      if (err?.name === 'AbortError' || signal?.aborted) return
      console.error('[STAGE] Error fetching competition data:', err)
    } finally {
      if (!signal?.aborted) {
        setIsLoadingData(false)
      }
    }
  }, [stageState.speedRound])

  useEffect(() => {
    const applyStageState = (nextState, behindCurtain = false) => {
      if (behindCurtain) {
        setInstantSwap(true)
        if (instantSwapRafRef.current) cancelAnimationFrame(instantSwapRafRef.current)
        instantSwapRafRef.current = requestAnimationFrame(() => {
          instantSwapRafRef.current = requestAnimationFrame(() => {
            setInstantSwap(false)
            instantSwapRafRef.current = null
          })
        })
      }
      if (nextState?.layers?.replay && 'active' in nextState.layers.replay) {
        prevReplayActiveRef.current = Boolean(nextState.layers.replay.active)
      }
      setStageState((prev) => {
        const mergedLayers = { ...prev.layers }
        if (nextState?.layers) {
          for (const [k, v] of Object.entries(nextState.layers)) {
            mergedLayers[k] = v && typeof v === 'object' ? { ...(prev.layers?.[k] || {}), ...v } : v
          }
        }
        return {
          ...prev,
          ...nextState,
          boulderRotation: { ...prev.boulderRotation, ...(nextState.boulderRotation || {}) },
          branding: { ...prev.branding, ...(nextState.branding || {}) },
          layers: mergedLayers,
          stinger: { ...prev.stinger, ...(nextState.stinger || {}) }
        }
      })
    }

    const onPreviewMessage = (event) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) return
      if (event.data?.type === 'broadcast-preview-patch' && event.data.patch && typeof event.data.patch === 'object') {
        const patch = event.data.patch
        if (isolatedPreview) {
          applyStageState(patch, false)
        } else if (patch._triggerStinger) {
          if (patch._triggerStinger.clientId) {
            seenClientStingerIdsRef.current.add(patch._triggerStinger.clientId)
            if (seenClientStingerIdsRef.current.size > 30) {
              const firstKey = seenClientStingerIdsRef.current.values().next().value
              seenClientStingerIdsRef.current.delete(firstKey)
            }
          }
          if (pendingSwapTimerRef.current) {
            clearTimeout(pendingSwapTimerRef.current)
            pendingSwapTimerRef.current = null
          }
          pendingCommitRef.current = patch
          const swapDelayMs = triggerStingerCurtain({
            ...patch._triggerStinger,
            ephemeralId: `pv-${Date.now()}`
          })
          pendingSwapTimerRef.current = setTimeout(() => {
            pendingSwapTimerRef.current = null
            const committed = pendingCommitRef.current
            pendingCommitRef.current = null
            if (committed) applyStageState(committed, true)
          }, swapDelayMs)
        } else {
          applyStageState(patch, false)
        }
      }
    }
    window.addEventListener('message', onPreviewMessage)

    if (isolatedPreview) {
      fetchSponsors()
      return () => window.removeEventListener('message', onPreviewMessage)
    }

    const readyFallbackTimer = setTimeout(() => setStateReady(true), 1200)
    const socket = io()
    let isSocketConnected = false
    let lastPolledJson = ''
    socket.on('connect', () => { isSocketConnected = true })
    socket.on('disconnect', () => { isSocketConnected = false })
    const triggerStingerCurtain = (stingerObj) => {
      if (!stingerObj) return 0
      const { cutMs, totalMs } = resolveStingerTiming(stingerObj.style || 'diagonal-wipe', stingerObj.speed)
      if (stingerTimerRef.current) clearTimeout(stingerTimerRef.current)
      lastStingerFiredAtRef.current = Date.now()
      const stingerKey = stingerObj.ephemeralId || stingerObj.nonce || Date.now()
      setActiveStinger({ ...stingerObj, key: stingerKey })
      stingerTimerRef.current = setTimeout(() => {
        stingerTimerRef.current = null
        setActiveStinger((cur) => (cur?.key === stingerKey ? null : cur))
      }, totalMs + 450)
      return cutMs
    }

    const applyIncomingState = (nextState) => {
      if (!nextState) return
      setStateReady(true)

      const hasNewExplicitStinger = Boolean(
        nextState.stinger?.nonce && nextState.stinger.nonce !== lastStingerNonceRef.current
      )

      // Queued latest-wins commit: if a stinger cover swap is already pending and no newer stinger arrived,
      // update the queued payload so telemetry packets never cancel or bypass the cover barrier.
      if (pendingSwapTimerRef.current && !hasNewExplicitStinger) {
        pendingCommitRef.current = nextState
        return
      }
      if (replaySwapTimerRef.current && !hasNewExplicitStinger) {
        replayCommitRef.current = nextState
        return
      }

      if (hasNewExplicitStinger) {
        const isEmbeddedPreview = typeof window !== 'undefined' && window.self !== window.top
        const alreadyPlayedClientId = Boolean(
          nextState.stinger?.clientId && seenClientStingerIdsRef.current.has(nextState.stinger.clientId)
        )
        const recentlyPlayedInPreview =
          isEmbeddedPreview && Date.now() - lastStingerFiredAtRef.current < 350

        lastStingerNonceRef.current = nextState.stinger.nonce
        if (alreadyPlayedClientId || recentlyPlayedInPreview) {
          if (pendingSwapTimerRef.current) {
            pendingCommitRef.current = nextState
            return
          }
          applyStageState(nextState, false)
          return
        }
        if (pendingSwapTimerRef.current) {
          clearTimeout(pendingSwapTimerRef.current)
          pendingSwapTimerRef.current = null
        }
        if (replaySwapTimerRef.current) {
          clearTimeout(replaySwapTimerRef.current)
          replaySwapTimerRef.current = null
          replayCommitRef.current = null
        }
        pendingCommitRef.current = nextState
        const swapDelayMs = triggerStingerCurtain(nextState.stinger)
        // Cover -> Commit -> Reveal: swap layout behind the opaque stinger curtain
        pendingSwapTimerRef.current = setTimeout(() => {
          pendingSwapTimerRef.current = null
          const committed = pendingCommitRef.current
          pendingCommitRef.current = null
          if (committed) applyStageState(committed, true)
        }, swapDelayMs)
      } else {
        const nextReplayActive = Boolean(nextState.layers?.replay?.active)
        const replayChanged = hasLoadedInitialStateRef.current && nextReplayActive !== prevReplayActiveRef.current
        const stingerRecentlyFired = Date.now() - lastStingerFiredAtRef.current < 900

        // Auto-play broadcast replay stinger when replay state flips without an explicit stinger
        if (replayChanged && !stingerRecentlyFired) {
          const replayLayer = nextState.layers?.replay || {}
          const isHighlightMode = replayLayer.mode === 'highlight'
          replayCommitRef.current = nextState
          const swapDelayMs = triggerStingerCurtain({
            ephemeral: true,
            ephemeralId: `auto-replay-${Date.now()}`,
            style: 'replay-wipe',
            variant: nextReplayActive ? 'replay-enter' : 'live-return',
            label: nextReplayActive
              ? (replayLayer.label || (isHighlightMode ? 'HIGHLIGHT MOMENT' : 'INSTANT REPLAY'))
              : 'BACK TO LIVE',
            sublabel: nextReplayActive
              ? (replayLayer.sublabel || (isHighlightMode ? 'MOMEN PILIHAN' : replayLayer.speedLabel ? `REPLAY · ${replayLayer.speedLabel}` : 'VIDEO REPLAY'))
              : (nextState.branding?.channelName || 'LIVE CAMERA FEED'),
            accent: nextReplayActive ? (isHighlightMode ? 'gold' : 'crimson') : 'cobalt',
            speed: nextReplayActive ? 'normal' : 'fast'
          })
          replaySwapTimerRef.current = setTimeout(() => {
            replaySwapTimerRef.current = null
            const committed = replayCommitRef.current
            replayCommitRef.current = null
            if (committed) applyStageState(committed, true)
          }, swapDelayMs)
        } else {
          applyStageState(nextState, false)
        }
      }
    }

    socket.on('broadcast:direct-patch', (patch) => {
      if (!patch || typeof patch !== 'object') return
      if (patch._triggerStinger) {
        const st = patch._triggerStinger
        if (st.clientId) {
          if (seenClientStingerIdsRef.current.has(st.clientId)) return
          seenClientStingerIdsRef.current.add(st.clientId)
          if (seenClientStingerIdsRef.current.size > 30) {
            const firstKey = seenClientStingerIdsRef.current.values().next().value
            seenClientStingerIdsRef.current.delete(firstKey)
          }
        }
        if (pendingSwapTimerRef.current) {
          clearTimeout(pendingSwapTimerRef.current)
          pendingSwapTimerRef.current = null
        }
        pendingCommitRef.current = patch
        const swapDelayMs = triggerStingerCurtain({
          ...st,
          ephemeralId: st.clientId || `dp-${Date.now()}`
        })
        pendingSwapTimerRef.current = setTimeout(() => {
          pendingSwapTimerRef.current = null
          const committed = pendingCommitRef.current
          pendingCommitRef.current = null
          if (committed) applyStageState(committed, true)
        }, swapDelayMs)
      } else {
        applyStageState(patch, false)
      }
    })

    socket.on('broadcast:stinger', (stingerData) => {
      if (!stingerData) return
      if (stingerData.ephemeralId) {
        if (stingerData.ephemeralId !== lastEphemeralStingerRef.current) {
          lastEphemeralStingerRef.current = stingerData.ephemeralId
          triggerStingerCurtain(stingerData)
        }
        return
      }
      if (stingerData.nonce !== lastStingerNonceRef.current) {
        lastStingerNonceRef.current = stingerData.nonce
        triggerStingerCurtain(stingerData)
      }
    })

    socket.on('broadcast:flash-event', (payload) => {
      if (!payload) return
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current)
      setFlashEvent(payload)
      flashTimerRef.current = setTimeout(() => setFlashEvent(null), 3600)
    })

    socket.on('broadcast-state', applyIncomingState)

    socket.on('broadcast-sponsors-updated', fetchSponsors)
    socket.on('race-state', setRaceState)
    socket.on('score-updated', () => window.dispatchEvent(new CustomEvent('stage-refresh-boulder')))
    socket.on('speed-qualification-updated', () => window.dispatchEvent(new CustomEvent('stage-refresh-speed')))
    socket.on('speed-finals-updated', () => window.dispatchEvent(new CustomEvent('stage-refresh-speed')))

    fetch('/api/broadcast/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        hasLoadedInitialStateRef.current = true
        if (s) {
          lastStingerNonceRef.current = s.stinger?.nonce || 0
          prevReplayActiveRef.current = Boolean(s.layers?.replay?.active)
          setStageState((prev) => ({
            ...prev,
            ...s,
            boulderRotation: { ...prev.boulderRotation, ...(s.boulderRotation || {}) },
            branding: { ...prev.branding, ...(s.branding || {}) },
            layers: { ...prev.layers, ...(s.layers || {}) },
            stinger: { ...prev.stinger, ...(s.stinger || {}) }
          }))
        }
        setStateReady(true)
      })
      .catch(() => {
        hasLoadedInitialStateRef.current = true
        setStateReady(true)
      })

    fetchSponsors()

    const pollTimer = setInterval(async () => {
      if (isSocketConnected) return
      try {
        const res = await fetch('/api/broadcast/state', { cache: 'no-store' })
        if (!res.ok) return
        const text = await res.text()
        if (!text || text === lastPolledJson) return
        lastPolledJson = text
        const nextState = JSON.parse(text)
        applyIncomingState(nextState)
      } catch {
        // ignore transient polling errors
      }
    }, 1000)

    const bSocket = io('/boulder')
    bSocket.on('sync-time', (data) => {
      setBoulderTimer((prev) => ({
        phase: data.phase,
        timeLeft: data.timeLeft,
        isPaused: data.isPaused,
        config: data.config || prev.config
      }))
    })

    const onObsChange = (ev) => {
      if (ev?.detail?.isVisible || ev?.detail?.isActive) setSceneKey((k) => k + 1)
    }
    window.addEventListener('obsSourceVisibleChanged', onObsChange)
    window.addEventListener('obsSourceActiveChanged', onObsChange)

    return () => {
      clearTimeout(readyFallbackTimer)
      clearInterval(pollTimer)
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current)
      if (stingerTimerRef.current) clearTimeout(stingerTimerRef.current)
      if (pendingSwapTimerRef.current) clearTimeout(pendingSwapTimerRef.current)
      if (replaySwapTimerRef.current) clearTimeout(replaySwapTimerRef.current)
      if (instantSwapRafRef.current) cancelAnimationFrame(instantSwapRafRef.current)
      window.removeEventListener('message', onPreviewMessage)
      window.removeEventListener('obsSourceVisibleChanged', onObsChange)
      window.removeEventListener('obsSourceActiveChanged', onObsChange)
      socket.disconnect()
      bSocket.disconnect()
    }
  }, [fetchSponsors, isolatedPreview])

  useEffect(() => {
    const controller = new AbortController()
    fetchCompetitionData(effectiveCategory, effectiveCompetitionId, controller.signal)

    const onRefresh = () => fetchCompetitionData(effectiveCategory, effectiveCompetitionId, controller.signal)
    window.addEventListener('stage-refresh-boulder', onRefresh)
    window.addEventListener('stage-refresh-speed', onRefresh)
    return () => {
      controller.abort()
      window.removeEventListener('stage-refresh-boulder', onRefresh)
      window.removeEventListener('stage-refresh-speed', onRefresh)
    }
  }, [effectiveCategory, effectiveCompetitionId, stageState.speedRound, fetchCompetitionData])

  const getActiveClimberForRoute = useCallback(
    (routeNum) => {
      if (!climbers.length) return null
      const numRoute = Number(routeNum)
      const routeScores = boulderRouteScores[numRoute] || {}
      const assignments = stageState.boulderRotation?.routeAssignments || {}
      const explicitId = assignments[numRoute]
      if (explicitId) {
        const assigned = climbers.find((c) => Number(c.id) === Number(explicitId))
        if (assigned) return { climber: assigned, score: routeScores[assigned.id] || null, status: 'ON-MAT' }
      }

      const isSplitLayout =
        stageState.layoutMode === 'split-2' ||
        stageState.layoutMode === 'split-3' ||
        stageState.layoutMode === 'split-4'
      const isConcurrentActive = stageState.boulderFormat === 'concurrent' || isSplitLayout

      // Sequential Finals format ('rotation-single') on single-cam layouts: only focused route shows active athlete
      if (!isConcurrentActive) {
        const activeRoute = Number(stageState.boulderFocusRoute || 1)
        if (numRoute !== activeRoute) {
          return { climber: null, score: null, status: 'WAITING' }
        }
        if (stageState.boulderFocusMode === 'climber' && stageState.boulderFocusClimberId) {
          const locked = climbers.find((c) => Number(c.id) === Number(stageState.boulderFocusClimberId))
          if (locked) return { climber: locked, score: routeScores[locked.id] || null, status: 'ON-MAT' }
        }
      }

      // Collect IDs already manually assigned to other visible split routes so Auto never duplicates them
      const visibleSplitCount =
        stageState.layoutMode === 'split-4' ? 4 : stageState.layoutMode === 'split-3' ? 3 : 2
      const activeSplitRoutes = (stageState.splitRoutes || [1, 2, 3, 4]).slice(0, visibleSplitCount).map(Number)
      const manuallyTakenIds = new Set(
        activeSplitRoutes
          .filter((r) => r !== numRoute && assignments[r])
          .map((r) => Number(assignments[r]))
      )

      const unfinalized = climbers.filter((c) => {
        if (manuallyTakenIds.has(Number(c.id))) return false
        const s = routeScores[c.id]
        return !s || !(s.is_finalized === 1 || s.is_finalized === true)
      })

      if (unfinalized.length > 0) {
        if (isConcurrentActive) {
          // Order among auto-resolved split routes so consecutive auto slots pick distinct climbers
          const autoRoutes = activeSplitRoutes.filter((r) => !assignments[r])
          const autoIdx = Math.max(0, autoRoutes.indexOf(numRoute))
          const candidate = unfinalized[autoIdx] || unfinalized[autoIdx % unfinalized.length]
          if (candidate) {
            return { climber: candidate, score: routeScores[candidate.id] || null, status: 'ON-MAT' }
          }
          return { climber: null, score: null, status: 'WAITING' }
        }
        const first = unfinalized[0]
        return { climber: first, score: routeScores[first.id] || null, status: 'ON-MAT' }
      }

      // Fallback when all athletes on this route are finalized: pick distinct athlete per split slot
      if (isConcurrentActive) {
        const available = climbers.filter((c) => !manuallyTakenIds.has(Number(c.id)))
        const pool = available.length > 0 ? available : climbers
        const autoRoutes = activeSplitRoutes.filter((r) => !assignments[r])
        const autoIdx = Math.max(0, autoRoutes.indexOf(numRoute))
        const picked = pool[autoIdx % pool.length]
        return picked ? { climber: picked, score: routeScores[picked.id] || null, status: 'DONE' } : { climber: null, score: null, status: 'DONE' }
      }
      const last = climbers[climbers.length - 1]
      return { climber: last, score: routeScores[last.id] || null, status: 'DONE' }
    },
    [
      climbers,
      boulderRouteScores,
      stageState.layoutMode,
      stageState.boulderFormat,
      stageState.boulderFocusMode,
      stageState.boulderFocusRoute,
      stageState.boulderFocusClimberId,
      stageState.boulderRotation,
      stageState.splitRoutes
    ]
  )

  const focusedBoulderData = useMemo(() => {
    if (effectiveCategory !== 'boulder' || !climbers.length) return null
    let targetClimber = null
    let targetScore = null
    const routeNum = stageState.boulderFocusRoute || 1

    if (stageState.boulderFocusMode === 'climber' && stageState.boulderFocusClimberId) {
      targetClimber = climbers.find((c) => Number(c.id) === Number(stageState.boulderFocusClimberId)) || climbers[0]
      targetScore = (boulderRouteScores[routeNum] || {})[targetClimber.id] || null
    } else {
      const active = getActiveClimberForRoute(routeNum)
      targetClimber = active?.climber || null
      targetScore = active?.score || null
    }

    if (!targetClimber) return null
    const lbEntry = boulderLeaderboard.find((l) => Number(l.id) === Number(targetClimber.id))
    const totalTops = (lbEntry?.scores || []).filter((s) => s.isTop).length
    const totalZones = (lbEntry?.scores || []).filter((s) => s.isZone).length
    const totalAttempts = (lbEntry?.scores || []).reduce((acc, score) => acc + boulderAttempts(score), 0)

    return {
      climber: targetClimber,
      score: targetScore,
      routeNumber: routeNum,
      totalScore: lbEntry?.totalScore || 0,
      rank: lbEntry?.rank || null,
      totalTops: lbEntry ? totalTops : (targetScore?.reached_top ? 1 : 0),
      totalZones: lbEntry ? totalZones : (targetScore?.reached_zone ? 1 : 0),
      totalAttempts: lbEntry ? totalAttempts : boulderAttempts(targetScore)
    }
  }, [
    effectiveCategory,
    climbers,
    stageState.boulderFocusMode,
    stageState.boulderFocusClimberId,
    stageState.boulderFocusRoute,
    boulderRouteScores,
    boulderLeaderboard,
    getActiveClimberForRoute
  ])

  const splitTwoLowerThirds = useMemo(() => {
    if (effectiveCategory !== 'boulder' || stageState.layoutMode !== 'split-2' || !climbers.length) {
      return []
    }
    const routes = (stageState.splitRoutes || [1, 2]).slice(0, 2)
    return routes
      .map((routeNum) => {
        const active = getActiveClimberForRoute(routeNum)
        const targetClimber = active?.climber || null
        const targetScore = active?.score || null
        if (!targetClimber) return null

        const lbEntry = boulderLeaderboard.find((l) => Number(l.id) === Number(targetClimber.id))
        const totalTops = (lbEntry?.scores || []).filter((s) => s.isTop).length
        const totalZones = (lbEntry?.scores || []).filter((s) => s.isZone).length
        const totalAttempts = (lbEntry?.scores || []).reduce((acc, score) => acc + boulderAttempts(score), 0)

        return {
          routeNumber: routeNum,
          climber: targetClimber,
          score: targetScore,
          totalScore: lbEntry?.totalScore || 0,
          totalTops: lbEntry ? totalTops : (targetScore?.reached_top ? 1 : 0),
          totalZones: lbEntry ? totalZones : (targetScore?.reached_zone ? 1 : 0),
          totalAttempts: lbEntry ? totalAttempts : boulderAttempts(targetScore)
        }
      })
      .filter(Boolean)
  }, [
    effectiveCategory,
    stageState.layoutMode,
    stageState.splitRoutes,
    climbers,
    boulderLeaderboard,
    getActiveClimberForRoute
  ])

  const { layers, layoutMode, branding } = stageState
  const camSources = resolveCameraSources(layers.camera || {})
  const cameraProgram = camSources.program
  const cameraCam2Configured = camSources.cam2Configured
  const [displayProgram, setDisplayProgram] = useState('cam1')
  const [cameraReady, setCameraReady] = useState({ cam1: false, cam2: false })
  // When Cam 2 cannot open while Cam 1 is running (device busy / USB
  // bandwidth), fall back to opening only the Program camera. Switching then
  // takes ~1 s of re-open instead of silently staying on Cam 1.
  const [cam2DualFailed, setCam2DualFailed] = useState(false)

  useEffect(() => {
    setCameraReady({ cam1: false, cam2: false })
    setCam2DualFailed(false)
    setDisplayProgram('cam1')
  }, [
    layers.camera?.enabled,
    camSources.cam1DeviceId,
    camSources.cam1StreamUrl,
    camSources.cam2DeviceId,
    camSources.cam2StreamUrl
  ])

  const cameraSingleFeed = cameraCam2Configured && cam2DualFailed

  useEffect(() => {
    if (!cameraCam2Configured || cameraProgram === 'cam1') {
      setDisplayProgram('cam1')
      return
    }
    if (cameraReady.cam2 || isolatedPreview || cameraSingleFeed) setDisplayProgram('cam2')
  }, [cameraCam2Configured, cameraProgram, cameraReady.cam2, isolatedPreview, cameraSingleFeed])

  const showCam1Feed = !cameraSingleFeed || cameraProgram === 'cam1'
  const showCam2Feed = cameraCam2Configured && (!cameraSingleFeed || cameraProgram === 'cam2')

  const isFrameMode = layoutMode === 'frame-leaderboard'
  const isObservationMode = layoutMode === 'observation'
  const isSplitView =
    layoutMode === 'split-2' ||
    layoutMode === 'split-3' ||
    layoutMode === 'split-4' ||
    layoutMode === 'pip-leaderboard'

  const isReplay = Boolean(layers.replay?.active)
  const showIntroSlate = Boolean(layers.introSlate?.visible)
  const showSponsorSlate = Boolean(layers.sponsorShowcase?.visible && (layers.sponsorShowcase?.mode || 'slate') === 'slate')
  const showSponsorOverlay = Boolean(layers.sponsorShowcase?.visible && (layers.sponsorShowcase?.mode || 'slate') !== 'slate')
  const showStartList = Boolean(layers.startList?.visible)
  const showPodium = Boolean(layers.podium?.visible)
  const showResults = Boolean(layers.leaderboard?.visible)
  const hasBlockingModal = Boolean(layers.bumper?.visible || showIntroSlate || showSponsorSlate || showResults || showStartList || showPodium)

  const showSpotlight = Boolean(
    layers.athleteIntro?.visible && effectiveCategory === 'boulder' && focusedBoulderData && !hasBlockingModal
  )
  const showLowerThird = Boolean(
    layers.lowerThird?.visible && !showSpotlight && !hasBlockingModal && !isReplay && !isObservationMode && !showSponsorOverlay
  )
  const showTimer = Boolean(
    layers.timer?.visible && effectiveCategory === 'boulder' && !isReplay && !hasBlockingModal
  )
  const showsSplitHud = !isFrameMode && (layers.splitHud?.visible || isSplitView) && layoutMode !== 'single' && !isObservationMode
  const hasHeader = Boolean(layers.headerBar?.visible)

  // Background Music (No-Copyright) + Occasional Now-Playing Screen Pill
  const bgmLayer = layers.bgm || DEFAULT_STAGE_STATE.layers.bgm
  const bgmPlaying = Boolean(bgmLayer.playing)
  const bgmTrackId = bgmLayer.trackId || 'summit-horizon'
  const bgmVolume = bgmLayer.volume ?? 0.35
  const bgmMuted = Boolean(bgmLayer.muted)
  const bgmCustomUrl = bgmLayer.customUrl || ''
  const bgmShowNowPlaying = bgmLayer.showNowPlaying !== false
  const bgmPeriodicSec = Math.max(15, Number(bgmLayer.periodicSec) || 45)
  const bgmAnnounceNonce = Number(bgmLayer.announceNonce || 0)

  const triggerNowPlaying = useCallback((meta) => {
    if (nowPlayingTimerRef.current) clearTimeout(nowPlayingTimerRef.current)
    setNowPlayingToast({
      key: `${meta.id}-${Date.now()}`,
      title: meta.title,
      artist: meta.artist
    })
    nowPlayingTimerRef.current = setTimeout(() => {
      setNowPlayingToast(null)
      nowPlayingTimerRef.current = null
    }, 6500)
  }, [])

  useEffect(() => {
    const isEmbeddedPreview = typeof window !== 'undefined' && window.self !== window.top
    if (isolatedPreview) bgmPlayerRef.current?.stop()
    if (!isolatedPreview && !isEmbeddedPreview) {
      if (!bgmPlayerRef.current) {
        bgmPlayerRef.current = new BroadcastBgmPlayer()
      }
      if (bgmPlaying) {
        bgmPlayerRef.current.start(bgmTrackId, bgmVolume, bgmCustomUrl)
        bgmPlayerRef.current.setVolume(bgmMuted ? 0 : bgmVolume)
      } else {
        bgmPlayerRef.current.stop()
      }
    }

    const meta = getTrackMeta(bgmTrackId, bgmLayer.title, bgmCustomUrl)
    const sig = `${bgmPlaying}|${bgmTrackId}|${bgmCustomUrl}`
    const nonceChanged = bgmAnnounceNonce > 0 && bgmAnnounceNonce !== lastBgmNonceRef.current

    if (nonceChanged) {
      lastBgmNonceRef.current = bgmAnnounceNonce
      triggerNowPlaying(meta)
    } else if (bgmPlaying && bgmShowNowPlaying && sig !== lastBgmSignatureRef.current) {
      triggerNowPlaying(meta)
    } else if (!bgmPlaying) {
      setNowPlayingToast(null)
    }
    lastBgmSignatureRef.current = sig
  }, [isolatedPreview, bgmPlaying, bgmTrackId, bgmVolume, bgmMuted, bgmCustomUrl, bgmLayer.title, bgmShowNowPlaying, bgmAnnounceNonce, triggerNowPlaying])

  useEffect(() => {
    if (!bgmPlaying || !bgmShowNowPlaying) return undefined
    const meta = getTrackMeta(bgmTrackId, bgmLayer.title, bgmCustomUrl)
    const interval = setInterval(() => {
      triggerNowPlaying(meta)
    }, bgmPeriodicSec * 1000)
    return () => clearInterval(interval)
  }, [bgmPlaying, bgmShowNowPlaying, bgmTrackId, bgmLayer.title, bgmCustomUrl, bgmPeriodicSec, triggerNowPlaying])

  useEffect(() => {
    return () => {
      if (bgmPlayerRef.current) bgmPlayerRef.current.stop()
      if (nowPlayingTimerRef.current) clearTimeout(nowPlayingTimerRef.current)
    }
  }, [])
  const roundPhase = stageState.boulderRotation?.roundPhase || 'climbing'
  const autoRoundBadge = normalizeRoundLabel(branding?.roundBadge || (effectiveCategory === 'speed'
    ? stageState.speedRound || competition?.status || 'QUALIFICATION'
    : competition?.round || 'FINAL'))
  const autoCategoryBanner = broadcastCategoryTitle(
    branding?.categoryBanner || competition?.name,
    effectiveCategory === 'speed' ? 'SPEED CLIMBING' : 'BOULDER'
  )

  const activeLayoutKey = hasBlockingModal
    ? null
    : isFrameMode
    ? 'frame-leaderboard'
    : isObservationMode
    ? 'observation'
    : showsSplitHud
    ? layoutMode
    : 'single'

  const activeModalKey = showIntroSlate
    ? 'intro-slate'
    : layers.bumper?.visible
    ? 'bumper'
    : showSponsorSlate
    ? 'sponsor-slate'
    : showPodium
    ? 'podium'
    : showStartList
    ? 'start-list'
    : showResults
    ? 'leaderboard'
    : null

  const layoutEnterTransition = instantSwap
    ? { duration: 0 }
    : { duration: 0.32, ease: [0.16, 1, 0.3, 1] }
  const layoutExitTransition = instantSwap
    ? { duration: 0 }
    : { duration: 0.18, ease: [0.4, 0, 1, 1] }

  return (
    <MotionConfig reducedMotion="never">
      <OverlayLayout>
        <div className={`stage-viewport w-full h-full flex items-center justify-center overflow-hidden ${previewMode ? 'broadcast-preview' : ''}`}>
          <div
            style={{
              width: '1920px',
              height: '1080px',
              transform: `scale(${stageScale})`,
              transformOrigin: 'center center',
              flexShrink: 0
            }}
            className="stage-canvas relative overflow-hidden select-none"
          >
          {layers.camera?.enabled &&
            !hasBlockingModal &&
            !isFrameMode &&
            layoutMode !== 'pip-leaderboard' &&
            !['split-2', 'split-3', 'split-4'].includes(layoutMode) && (
            <>
              {showCam1Feed && (
                <BroadcastCameraFeed
                  key="cam1"
                  deviceId={camSources.cam1DeviceId}
                  deviceLabel={layers.camera.deviceLabel}
                  streamUrl={camSources.cam1StreamUrl}
                  lutConfig={displayProgram === 'cam1' || !cameraCam2Configured ? stageState.cameraLut : null}
                  mirror={Boolean(layers.camera.mirror)}
                  previewOnly={isolatedPreview}
                  onReady={() =>
                    setCameraReady((prev) => (prev.cam1 ? prev : { ...prev, cam1: true }))
                  }
                  className={`absolute inset-0 z-0 pointer-events-none ${
                    cameraCam2Configured && displayProgram === 'cam2' ? 'invisible' : ''
                  }`}
                />
              )}
              {showCam2Feed && (
                <BroadcastCameraFeed
                  key={cameraSingleFeed ? 'cam2-single' : 'cam2'}
                  deviceId={camSources.cam2DeviceId}
                  deviceLabel={layers.camera.cam2Label || layers.camera.deviceLabel}
                  streamUrl={camSources.cam2StreamUrl}
                  lutConfig={displayProgram === 'cam2' ? stageState.cameraLut : null}
                  mirror={Boolean(layers.camera.mirror)}
                  previewOnly={isolatedPreview}
                  allowDefaultFallback={false}
                  onReady={() =>
                    setCameraReady((prev) => (prev.cam2 ? prev : { ...prev, cam2: true }))
                  }
                  onError={() => {
                    if (!cameraSingleFeed) setCam2DualFailed(true)
                  }}
                  className={`absolute inset-0 z-0 pointer-events-none ${
                    displayProgram === 'cam2' ? '' : 'invisible'
                  }`}
                />
              )}
            </>
          )}
          {stateReady && (
          <div key={sceneKey} className="absolute inset-0 pointer-events-none">
          {/* 0. LIVESTREAM DATA SYNC INDICATOR (Preview-only inside graphics-safe bounds) */}
          <AnimatePresence>
            {previewMode && isLoadingData && !hasBlockingModal && (
              <motion.div
                key="stage-sync-indicator"
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-none fixed top-[64px] left-1/2 -translate-x-1/2 z-40"
              >
                <div
                  className="inline-flex items-center gap-2 px-3 py-1 border border-white/15 text-white shadow-lg"
                  style={{
                    background: 'linear-gradient(180deg, #131B2E 0%, #0A0F1D 100%)',
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14), inset 0 2px 0 #F59E0B'
                  }}
                >
                  <span className="size-3 rounded-full border-2 border-white/25 border-t-[#F59E0B] animate-spin" />
                  <span className="bc-data text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#E2E8F0]">
                    Memuat Data Siaran...
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 1. UNIFIED ACTIVE STAGE LAYOUT SLOT (mode="wait" prevents overlapping exits/enters) */}
          <AnimatePresence mode="wait">
            {activeLayoutKey === 'frame-leaderboard' && (
              <motion.div
                key="layout-frame-leaderboard"
                initial={{ opacity: instantSwap ? 1 : 0 }}
                animate={{ opacity: 1, transition: layoutEnterTransition }}
                exit={{ opacity: instantSwap ? 1 : 0, transition: layoutExitTransition }}
                className="absolute inset-0 pointer-events-none"
              >
                <SoloRayaFrameWithLeaderboard
                  branding={branding}
                  cameraLut={stageState.cameraLut}
                  sponsors={sponsors}
                  category={effectiveCategory}
                  competition={competition}
                  boulderLeaderboard={boulderLeaderboard}
                  speedLeaderboard={speedLeaderboard}
                  speedRound={stageState.speedRound}
                  boulderTimer={boulderTimer}
                  showTimer={showTimer}
                  isReplay={isReplay}
                  replay={layers.replay}
                  hasTicker={layers.ticker?.visible}
                  focusedBoulderData={focusedBoulderData}
                  raceState={raceState}
                  climbers={climbers}
                  showLowerThird={showLowerThird}
                  categoryBanner={autoCategoryBanner}
                  roundBadge={autoRoundBadge}
                  roundPhase={roundPhase}
                  lowerThirdVariant={layers.lowerThird?.variant || 'lt-default'}
                  flashEvent={isReplay ? null : flashEvent}
                  isLoading={isLoadingData}
                  camera={layers.camera}
                  isolatedPreview={isolatedPreview}
                />
              </motion.div>
            )}

            {activeLayoutKey === 'observation' && (
              <motion.div
                key="layout-observation"
                initial={{ opacity: instantSwap ? 1 : 0 }}
                animate={{ opacity: 1, transition: layoutEnterTransition }}
                exit={{ opacity: instantSwap ? 1 : 0, transition: layoutExitTransition }}
                className="absolute inset-0 pointer-events-none"
              >
                <ObservationHud
                  competition={competition}
                  boulderTimer={boulderTimer}
                  climbers={climbers}
                  splitRoutes={stageState.splitRoutes || [1, 2, 3, 4]}
                  focusedRoute={stageState.boulderFocusRoute || 1}
                  hasTicker={layers.ticker?.visible}
                  categoryBanner={autoCategoryBanner}
                  roundBadge={autoRoundBadge}
                />
              </motion.div>
            )}

            {activeLayoutKey && showsSplitHud && (
              <motion.div
                key={`layout-${layoutMode}`}
                initial={{ opacity: instantSwap ? 1 : 0 }}
                animate={{ opacity: 1, transition: layoutEnterTransition }}
                exit={{ opacity: instantSwap ? 1 : 0, transition: layoutExitTransition }}
                className="absolute inset-0 pointer-events-none"
              >
                <SplitScreenHud
                  layoutMode={layoutMode}
                  cameraLut={stageState.cameraLut}
                  category={effectiveCategory}
                  competition={competition}
                  branding={branding}
                  sponsors={sponsors}
                  splitRoutes={stageState.splitRoutes || [1, 2, 3, 4]}
                  getActiveClimberForRoute={getActiveClimberForRoute}
                  focusedRoute={stageState.boulderFocusRoute || 1}
                  boulderLeaderboard={boulderLeaderboard}
                  speedLeaderboard={speedLeaderboard}
                  speedRound={stageState.speedRound}
                  climbers={climbers}
                  focusedClimberId={focusedBoulderData?.climber?.id || null}
                  roundBadge={autoRoundBadge}
                  categoryBanner={autoCategoryBanner}
                  raceState={raceState}
                  flashEvent={isReplay ? null : flashEvent}
                  hasHeaderBar={hasHeader}
                  hasLowerThird={showLowerThird}
                  hasTicker={layers.ticker?.visible}
                  replay={layers.replay}
                  timer={showTimer ? boulderTimer : null}
                  timerPosition={layers.timer?.position}
                  maskEmptySlots={layers.splitHud?.maskEmptySlots !== false}
                  isLoading={isLoadingData}
                  camera={layers.camera}
                  isolatedPreview={isolatedPreview}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {/* 2. COMPACT BROADCAST CORNER BUG FOR CAMERA MODES (Non-Frame, No Full-Width White Strip Blocking Video) */}
          <AnimatePresence>
            {!isFrameMode && !hasBlockingModal && !showIntroSlate && hasHeader && !layers.bumper?.visible && (
              <motion.div
                key="top-corner-bug"
                initial={{ x: -48, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -72, opacity: 0, transition: { duration: 0.28, ease: [0.4, 0, 1, 1] } }}
                transition={{ duration: 0.44, ease: [0.16, 1, 0.3, 1] }}
                className="fixed broadcast-top broadcast-left z-20"
              >
                <ChampionshipCornerBug branding={branding} isLive={!isReplay} />
              </motion.div>
            )}
          </AnimatePresence>

          {/* 2b. SYMMETRICAL CENTERED BROADCAST EVENT RAIL IN SPLIT / CAMERA MODES */}
          <AnimatePresence>
            {!isFrameMode &&
              !hasBlockingModal &&
              !showIntroSlate &&
              !layers.bumper?.visible &&
              showsSplitHud &&
              (autoCategoryBanner || autoRoundBadge) && (
                <motion.div
                  key="top-center-event-rail"
                  initial={{ opacity: 1 }}
                  animate={{ opacity: 1 }}
                  exit={{ y: -42, opacity: 0, transition: { duration: 0.28, ease: [0.4, 0, 1, 1] } }}
                  className="fixed broadcast-top left-1/2 -translate-x-1/2 z-20"
                  style={{ filter: 'drop-shadow(0 6px 16px rgba(0,0,0,0.42))' }}
                >
                  <div className="inline-flex h-[52px] items-stretch">
                    <motion.div
                      initial={{ y: -36, x: -16, opacity: 0 }}
                      animate={{ y: 0, x: 0, opacity: 1 }}
                      transition={{ duration: 0.42, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                      className="inline-flex h-[52px] items-center px-6 bc-display text-sm font-black italic uppercase tracking-[0.12em] text-white"
                      style={{
                        background:
                          effectiveCategory === 'speed'
                            ? 'linear-gradient(118deg, #EF4444 0%, #DC1C2E 52%, #B91C1C 100%)'
                            : RIBBON_PALETTE.cobaltGrad,
                        clipPath: RIBBON_CLIPS.slantSm
                      }}
                    >
                      {broadcastCategoryTitle(
                        autoCategoryBanner || (effectiveCategory === 'speed' ? 'SPEED' : 'BOULDER'),
                        effectiveCategory === 'speed' ? 'SPEED' : 'BOULDER'
                      )}
                    </motion.div>

                    {autoRoundBadge && (
                      <motion.div
                        initial={{ y: -36, x: -16, opacity: 0 }}
                        animate={{ y: 0, x: 0, opacity: 1 }}
                        transition={{ duration: 0.42, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        className="-ml-2 inline-flex h-[52px] items-center px-6 bc-display text-sm font-black italic uppercase tracking-[0.12em] text-[#1B2028]"
                        style={{
                          background: RIBBON_PALETTE.goldGrad,
                          clipPath: RIBBON_CLIPS.slantSm
                        }}
                      >
                        {normalizeRoundLabel(autoRoundBadge)}
                      </motion.div>
                    )}

                    <motion.div
                      initial={{ y: -36, x: -16, opacity: 0 }}
                      animate={{ y: 0, x: 0, opacity: 1 }}
                      transition={{ duration: 0.42, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
                      className="-ml-2 inline-flex h-[52px] items-center gap-2 px-6 bc-data text-xs font-black uppercase tracking-[0.12em] text-white"
                      style={{
                        background: RIBBON_PALETTE.gunmetalGrad,
                        clipPath: RIBBON_CLIPS.slantSm,
                        boxShadow: `inset 0 -3px 0 ${
                          roundPhase === 'hold' ? '#EF4444' : roundPhase === 'changeover' ? '#FFCA14' : '#10B981'
                        }`
                      }}
                    >
                      <span
                        className="size-2 rounded-full flex-shrink-0 animate-pulse"
                        style={{
                          backgroundColor:
                            roundPhase === 'hold' ? '#EF4444' : roundPhase === 'changeover' ? '#FFCA14' : '#10B981'
                        }}
                      />
                      <span>
                        {roundPhase === 'hold'
                          ? 'TECHNICAL HOLD'
                          : roundPhase === 'changeover'
                          ? 'PERGANTIAN ATLET'
                          : roundPhase === 'official'
                          ? 'HASIL RESMI'
                          : roundPhase === 'observation'
                          ? 'OBSERVASI RUTE'
                          : 'SEDANG MEMANJAT'}
                      </span>
                    </motion.div>
                  </div>
                </motion.div>
              )}
          </AnimatePresence>

          {/* 4. REPLAY / HIGHLIGHT FRAME & HUD */}
          <AnimatePresence>
            {isReplay && !isFrameMode && !showsSplitHud && !hasBlockingModal && (
              <ReplayViewportFrame mode={layers.replay?.mode} fullSafe />
            )}
          </AnimatePresence>
          <AnimatePresence>
            {isReplay && !showsSplitHud && !hasBlockingModal && (
              <ReplayBadge replay={layers.replay} hasHeaderBar={isFrameMode || hasHeader} />
            )}
          </AnimatePresence>

          {/* 5. SPONSOR CORNER BUG */}
          <AnimatePresence>
            {layers.sponsorBug?.visible && !hasBlockingModal && !isReplay && (
              <SponsorCornerBug
                sponsors={sponsors}
                config={layers.sponsorBug}
                hasReplayBadge={layers.replay?.active}
                hasHeaderBar={!isFrameMode && layers.headerBar?.visible}
                isFrameMode={isFrameMode}
                showsSplitHud={showsSplitHud}
                isObservationMode={isObservationMode}
              />
            )}
          </AnimatePresence>

          {/* 6. BOULDER LIVE TIMER (Non-Frame Modes, aligned on top baseline) */}
          <AnimatePresence>
            {!isFrameMode && !isObservationMode && showTimer && (
              <BoulderTimerWidget
                timer={boulderTimer}
                position={showsSplitHud ? 'top-right' : (layers.timer?.position || 'top-right')}
                hasHeaderBar={layers.headerBar?.visible}
                hasTicker={layers.ticker?.visible}
              />
            )}
          </AnimatePresence>

          {/* 7. CELEBRATORY FLASH BANNER */}
          <AnimatePresence>
            {flashEvent && !isReplay && !hasBlockingModal && (
              <BroadcastFlashBanner event={flashEvent} climbers={climbers} />
            )}
          </AnimatePresence>

          {/* 8. ATHLETE INTRO / START-LIST SPOTLIGHT */}
          <AnimatePresence>
            {showSpotlight && (
              <AthleteIntroSpotlight data={focusedBoulderData} branding={branding} />
            )}
          </AnimatePresence>

          {/* 9. LOWER THIRD (Non-Frame Modes) */}
          <AnimatePresence>
            {!isFrameMode && showLowerThird && (
              effectiveCategory === 'speed' ? (
                <SpeedLowerThirdWrapper
                  raceState={raceState}
                  competition={competition}
                  climbers={climbers}
                  speedRound={stageState.speedRound}
                  hasTicker={layers.ticker?.visible}
                />
              ) : (
                <motion.div
                  key={`boulder-lt-${layoutMode}`}
                  initial={{ opacity: 1 }}
                  animate={{ opacity: 1 }}
                  exit={{ x: -64, opacity: 0, transition: { duration: 0.3, ease: [0.4, 0, 1, 1] } }}
                  className={`fixed broadcast-left broadcast-right z-20 flex flex-col items-center gap-2 ${layers.ticker?.visible ? 'broadcast-stage-with-ticker' : 'broadcast-bottom'}`}
                >
                  {layoutMode === 'split-2' && splitTwoLowerThirds.length === 2 ? (
                    <div className="w-full grid grid-cols-2 gap-4 items-end">
                      {splitTwoLowerThirds.map((slot, idx) => (
                        <div key={`split-lt-${slot.routeNumber}`} className="w-full min-w-0">
                          <SoloRayaBoulderLowerThird
                            climber={slot.climber}
                            score={slot.score}
                            totalTops={slot.totalTops}
                            totalZones={slot.totalZones}
                            totalAttempts={slot.totalAttempts}
                            totalScore={slot.totalScore}
                            routeNumber={slot.routeNumber}
                            competitionId={effectiveCompetitionId}
                            variant={layers.lowerThird?.variant || 'lt-default'}
                            flashEvent={isReplay ? null : flashEvent}
                            categoryLabel={autoCategoryBanner}
                            roundLabel={autoRoundBadge}
                            showRouteBadge
                            compact
                            delayOffset={idx * 0.14}
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    focusedBoulderData && (() => {
                      const ltVariant = layers.lowerThird?.variant || 'lt-default'
                      const ltMaxW =
                        ltVariant === 'lt-simple'
                          ? 'max-w-[720px]'
                          : ltVariant === 'lt-club' || ltVariant === 'lt-category'
                          ? 'max-w-[820px]'
                          : 'max-w-[1020px]'
                      return (
                        <div className={`w-full ${ltMaxW} flex flex-col gap-1.5`}>
                          <motion.div
                            initial={{ x: -28, opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            transition={{ duration: 0.38, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                            className="flex items-center gap-1 pl-2"
                          >
                            <CategoryBannerPill label={autoCategoryBanner} />
                            <RoundBadgePill round={autoRoundBadge} />
                            <RoundPhasePill phase={roundPhase} />
                          </motion.div>
                          <SoloRayaBoulderLowerThird
                            climber={focusedBoulderData.climber}
                            score={focusedBoulderData.score}
                            totalTops={focusedBoulderData.totalTops}
                            totalZones={focusedBoulderData.totalZones}
                            totalAttempts={focusedBoulderData.totalAttempts}
                            totalScore={focusedBoulderData.totalScore}
                            routeNumber={focusedBoulderData.routeNumber}
                            competitionId={effectiveCompetitionId}
                            variant={ltVariant}
                            flashEvent={isReplay ? null : flashEvent}
                            categoryLabel={autoCategoryBanner}
                            roundLabel={autoRoundBadge}
                            showRouteBadge
                          />
                        </div>
                      )
                    })()
                  )}
                </motion.div>
              )
            )}
          </AnimatePresence>

          {/* 10. UNIFIED BLOCKING SLATE / MODAL OVERLAY */}
          <AnimatePresence>
            {activeModalKey === 'leaderboard' && (
              <motion.div
                key="stage-leaderboard"
                initial={instantSwap ? false : { opacity: 0, y: 36, clipPath: 'inset(0 0 24% 0)' }}
                animate={{ opacity: 1, y: 0, clipPath: 'inset(0 0 0% 0)', transition: instantSwap ? { duration: 0 } : { duration: 0.46, ease: [0.16, 1, 0.3, 1] } }}
                exit={instantSwap ? { opacity: 1, transition: { duration: 0 } } : { opacity: 0, y: 20, clipPath: 'inset(18% 0 0 0)', transition: { duration: 0.24, ease: [0.4, 0, 1, 1] } }}
                className={`fixed inset-0 z-20 flex items-center justify-center px-12 py-10 bg-[radial-gradient(ellipse_at_top,#132247_0%,#060C1D_65%,#030712_100%)] ${hasHeader ? 'pt-[72px]' : ''} ${layers.ticker?.visible ? 'pb-12' : ''}`}
              >
                <SoloRayaFullLeaderboardCard
                  category={effectiveCategory}
                  title={
                    effectiveCategory === 'speed'
                      ? `SPEED ${normalizeRoundLabel(stageState.speedRound || 'QUALIFICATION')}`
                      : `BOULDER ${normalizeRoundLabel(competition?.round || 'LEADERBOARD')}`
                  }
                  subtitle={`${branding?.kicker || ''} ${branding?.eventTitle || ''} ${branding?.eventSubtitle || ''}`.trim()}
                  list={effectiveCategory === 'speed' ? speedLeaderboard : boulderLeaderboard}
                  speedRound={stageState.speedRound}
                  headerLogos={branding?.headerLogos}
                  isLoading={isLoadingData}
                />
              </motion.div>
            )}

            {activeModalKey === 'start-list' && (
              <motion.div
                key="stage-start-list"
                initial={instantSwap ? false : { opacity: 0, y: 36, clipPath: 'inset(0 0 24% 0)' }}
                animate={{ opacity: 1, y: 0, clipPath: 'inset(0 0 0% 0)', transition: instantSwap ? { duration: 0 } : { duration: 0.46, ease: [0.16, 1, 0.3, 1] } }}
                exit={instantSwap ? { opacity: 1, transition: { duration: 0 } } : { opacity: 0, y: 20, clipPath: 'inset(18% 0 0 0)', transition: { duration: 0.24, ease: [0.4, 0, 1, 1] } }}
                className={`fixed broadcast-safe z-20 flex items-center justify-center ${hasHeader ? 'pt-[72px]' : ''} ${layers.ticker?.visible ? 'pb-12' : ''}`}
              >
                <StartListOverlayCard
                  title={layers.startList?.title || 'OFFICIAL START LIST'}
                  subtitle={`${autoCategoryBanner} • ${autoRoundBadge}`}
                  climbers={climbers}
                  routeAssignments={stageState.boulderRotation?.routeAssignments}
                  activeRoute={stageState.boulderFocusRoute || 1}
                  headerLogos={branding?.headerLogos}
                />
              </motion.div>
            )}

            {activeModalKey === 'podium' && (
              <motion.div
                key="stage-podium"
                initial={instantSwap ? false : { opacity: 0, y: 36, clipPath: 'inset(0 0 24% 0)' }}
                animate={{ opacity: 1, y: 0, clipPath: 'inset(0 0 0% 0)', transition: instantSwap ? { duration: 0 } : { duration: 0.46, ease: [0.16, 1, 0.3, 1] } }}
                exit={instantSwap ? { opacity: 1, transition: { duration: 0 } } : { opacity: 0, y: 20, clipPath: 'inset(18% 0 0 0)', transition: { duration: 0.24, ease: [0.4, 0, 1, 1] } }}
                className={`fixed inset-0 z-20 flex items-center justify-center px-12 py-10 bg-[radial-gradient(ellipse_at_top,#132247_0%,#060C1D_65%,#030712_100%)] ${hasHeader ? 'pt-[72px]' : ''} ${layers.ticker?.visible ? 'pb-12' : ''}`}
              >
                <PodiumCelebrationCard
                  title={layers.podium?.title || 'OFFICIAL PODIUM'}
                  subtitle={layers.podium?.subtitle || 'JUARA KEJUARAAN RESMI'}
                  category={effectiveCategory}
                  list={effectiveCategory === 'speed' ? speedLeaderboard : boulderLeaderboard}
                  speedRound={stageState.speedRound}
                  branding={branding}
                />
              </motion.div>
            )}

            {activeModalKey === 'sponsor-slate' && (
              <motion.div
                key="stage-sponsor-slate"
                initial={instantSwap ? false : { opacity: 0, scale: 1.03 }}
                animate={{ opacity: 1, scale: 1, transition: instantSwap ? { duration: 0 } : { duration: 0.35, ease: [0.16, 1, 0.3, 1] } }}
                exit={instantSwap ? { opacity: 1, transition: { duration: 0 } } : { opacity: 0, scale: 0.99, transition: { duration: 0.18, ease: [0.4, 0, 1, 1] } }}
                className="fixed inset-0 z-20"
              >
                <GeneratedSponsorBoard
                  showcase={layers.sponsorShowcase}
                  sponsors={sponsors}
                  branding={branding}
                  hasTicker={layers.ticker?.visible}
                />
              </motion.div>
            )}

            {activeModalKey === 'bumper' && (
              <motion.div
                key="stage-bumper"
                initial={instantSwap ? false : { opacity: 0, scale: 1.03 }}
                animate={{ opacity: 1, scale: 1, transition: instantSwap ? { duration: 0 } : { duration: 0.35, ease: [0.16, 1, 0.3, 1] } }}
                exit={instantSwap ? { opacity: 1, transition: { duration: 0 } } : { opacity: 0, scale: 0.99, transition: { duration: 0.18, ease: [0.4, 0, 1, 1] } }}
                className="fixed inset-0 z-30"
              >
                <BroadcastBreakBumper bumper={layers.bumper} sponsors={sponsors} branding={branding} />
              </motion.div>
            )}

            {activeModalKey === 'intro-slate' && (
              <motion.div
                key="stage-intro-slate"
                initial={instantSwap ? false : { opacity: 0, scale: 1.03 }}
                animate={{ opacity: 1, scale: 1, transition: instantSwap ? { duration: 0 } : { duration: 0.35, ease: [0.16, 1, 0.3, 1] } }}
                exit={instantSwap ? { opacity: 1, transition: { duration: 0 } } : { opacity: 0, scale: 0.99, transition: { duration: 0.18, ease: [0.4, 0, 1, 1] } }}
                className="fixed inset-0 z-30"
              >
                <GeneratedIntroSlate intro={layers.introSlate} branding={branding} sponsors={sponsors} />
              </motion.div>
            )}
          </AnimatePresence>

          {/* 10D. NON-BLOCKING SPONSOR OVERLAY (STRIP / PARTNER LOOP) */}
          <AnimatePresence>
            {showSponsorOverlay && !hasBlockingModal && (
              <GeneratedSponsorBoard
                showcase={layers.sponsorShowcase}
                sponsors={sponsors}
                branding={branding}
                hasTicker={layers.ticker?.visible}
              />
            )}
          </AnimatePresence>

          {/* 11. BOTTOM BROADCAST TICKER BAR */}
          <AnimatePresence>
            {layers.ticker?.visible && !hasBlockingModal && (
              <BroadcastTickerBar ticker={layers.ticker} sponsors={sponsors} />
            )}
          </AnimatePresence>

          {/* 12. OCCASIONAL NOW PLAYING MUSIC PILL */}
          <AnimatePresence>
            {nowPlayingToast && (
              <motion.div
                key={nowPlayingToast.key}
                initial={{ opacity: 0, x: -36, scale: 0.96 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -24, scale: 0.97 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className={`fixed left-8 z-30 pointer-events-none ${
                  layers.ticker?.visible ? 'bottom-16' : 'bottom-8'
                }`}
              >
                <div
                  className="flex items-center gap-3 border border-white/15 border-l-[3px] border-l-[#F59E0B] px-4 py-2.5 text-white shadow-[0_8px_24px_rgba(5,9,20,0.45)]"
                  style={{
                    background: 'linear-gradient(180deg, #131B2E 0%, #0A0F1D 100%)',
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14), 0 8px 24px rgba(5,9,20,0.45)'
                  }}
                >
                  <div className="flex items-end gap-[3px] h-5 px-1.5 py-1 bg-white/5 border border-white/15">
                    <span className="w-[3px] h-2 bg-[#F59E0B] animate-pulse" />
                    <span className="w-[3px] h-3.5 bg-[#10B981] animate-pulse" style={{ animationDelay: '150ms' }} />
                    <span className="w-[3px] h-2.5 bg-[#F59E0B] animate-pulse" style={{ animationDelay: '300ms' }} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="bc-data text-[10px] font-black uppercase tracking-[0.16em] text-[#F59E0B]">
                        Sedang Diputar
                      </span>
                      <span className="bg-[#10B981]/20 border border-[#10B981]/40 px-1.5 py-0.5 bc-data text-[9px] font-bold uppercase tracking-wider text-emerald-300">
                        No Copyright
                      </span>
                    </div>
                    <div className="bc-display text-sm font-black tracking-tight text-white truncate max-w-[340px]">
                      {nowPlayingToast.title}
                    </div>
                    <div className="bc-data text-[11px] font-medium text-[#94A3B8] truncate max-w-[340px]">
                      {nowPlayingToast.artist}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          </div>
          )}

          {/* 13. HTML5 STINGER TRANSITION CURTAIN (Kept outside sceneKey so OBS pulses never cut off an active stinger) */}
          <AnimatePresence>
            {activeStinger && (
              <BroadcastStingerOverlay
                key={activeStinger.key}
                stinger={activeStinger}
                branding={branding}
                sfxMuted={Boolean(layers?.bgm?.muted)}
                sfxVolume={layers?.bgm?.volume ?? 0.65}
                respectReducedMotion={false}
                onComplete={() => {
                  if (stingerTimerRef.current) {
                    clearTimeout(stingerTimerRef.current)
                    stingerTimerRef.current = null
                  }
                  setActiveStinger((cur) => (cur?.key === activeStinger.key ? null : cur))
                }}
              />
            )}
          </AnimatePresence>
          </div>
        </div>
      </OverlayLayout>
    </MotionConfig>
  )
}

/* ============================================================================
   LAYOUT & LAYER COMPONENTS (SOLO RAYA 2026 DESIGN SYSTEM)
============================================================================ */

function SoloRayaFrameWithLeaderboard({
  branding,
  cameraLut = null,
  sponsors = [],
  category,
  competition,
  boulderLeaderboard,
  speedLeaderboard,
  speedRound,
  boulderTimer,
  showTimer,
  isReplay,
  replay,
  hasTicker,
  focusedBoulderData,
  raceState,
  climbers,
  showLowerThird,
  categoryBanner,
  roundBadge,
  roundPhase = 'climbing',
  lowerThirdVariant = 'lt-default',
  flashEvent = null,
  isLoading = false,
  camera = null,
  isolatedPreview = false
}) {
  // Normalize Speed qualification/finals rows into leaderboard card shape when category === 'speed'
  const dockedRows = useMemo(() => {
    if (category === 'boulder') return boulderLeaderboard || []
    if (speedRound === 'finals') {
      return (speedLeaderboard || []).map(match => ({ id: match.id, match }))
    }
    return (speedLeaderboard || []).map((c) => ({
      id: c.climber_id || c.id,
      rank: c.rank || '-',
      name: c.name,
      scores: [],
      totalScore: c.total_time || 0,
      status: c.status
    }))
  }, [category, boulderLeaderboard, speedLeaderboard, speedRound])

  const activeSpeedIds = useMemo(() => {
    if (category !== 'speed' || !raceState) return []
    const ids = []
    const laneNames = [raceState?.laneA?.athleteName, raceState?.laneB?.athleteName].map(extractCleanName).filter(Boolean)
    if (raceState?.laneA?.athleteId) ids.push(raceState.laneA.athleteId)
    if (raceState?.laneB?.athleteId) ids.push(raceState.laneB.athleteId)
    if (laneNames.length > 0 && Array.isArray(dockedRows)) {
      dockedRows.forEach((r) => {
        if (r?.id && laneNames.includes(extractCleanName(r.name))) ids.push(r.id)
      })
    }
    return ids
  }, [category, raceState, dockedRows])

  return (
    <motion.div
      key="frame-leaderboard-layout"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      className={`pointer-events-none absolute broadcast-safe z-10 broadcast-stage-columns ${hasTicker ? 'broadcast-stage-with-ticker' : ''}`}
    >
      <div className="broadcast-stage-header">
        <BroadcastPlate tone="paper" className="broadcast-camera-header">
          <ChampionshipHeaderBar branding={branding} isLive={!isReplay} />
        </BroadcastPlate>
      </div>
      <motion.div
        className="broadcast-stage-camera broadcast-camera-cutout"
        initial={{ opacity: 0, scale: 0.985 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      >
        <BroadcastPlate tone="camera" className="relative z-10 flex h-full w-full min-h-0 flex-col overflow-hidden">
          {camera?.enabled && (
            <BroadcastCameraFeed
              {...programCameraProps(camera)}
              lutConfig={cameraLut}
              mirror={Boolean(camera.mirror)}
              previewOnly={isolatedPreview}
              className="absolute inset-0 z-0 pointer-events-none"
            />
          )}
          <AnimatePresence>
            {isReplay && <ReplayViewportFrame mode={replay?.mode} />}
          </AnimatePresence>
          <div className="z-10 flex items-start justify-between gap-2 px-4 pt-3">
            <AnimatePresence>
              {!isReplay && (
                <motion.div
                  key="frame-category-pills"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22 }}
                  className="flex flex-wrap items-center gap-2 drop-shadow-[0_3px_10px_rgba(2,8,28,0.65)]"
                >
                  <CategoryBannerPill label={categoryBanner} />
                  <RoundBadgePill round={roundBadge} active={false} />
                  <RoundPhasePill phase={roundPhase} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </BroadcastPlate>
      </motion.div>
      <motion.div
        className="broadcast-stage-dock"
        initial={{ x: 80, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 64, opacity: 0 }}
        transition={{ duration: 0.48, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
      >
        <BroadcastSidebarRail
          leaderboard={dockedRows}
          dockedTitle={category === 'speed' ? (speedRound === 'finals' ? 'SPEED FINAL' : 'SPEED STANDINGS') : 'LEADERBOARD'}
          category={category}
          maxRows={category === 'speed' ? (hasTicker ? 6 : 8) : (hasTicker ? 5 : 6)}
          climbers={climbers}
          focusedClimberId={focusedBoulderData?.climber?.id || null}
          activeClimberIds={activeSpeedIds}
          timerState={boulderTimer}
          showTimer={showTimer && category === 'boulder'}
          sponsors={sponsors}
          branding={branding}
          competition={competition}
          roundBadge={roundBadge}
          isLoading={isLoading}
        />
      </motion.div>
      {showLowerThird && (
        <div className="broadcast-stage-lower">
          {category === 'speed' ? (
            <SpeedLowerThirdContent
              raceState={raceState}
              competition={competition}
              climbers={climbers}
              speedRound={speedRound}
            />
          ) : (
            focusedBoulderData && (
              <SoloRayaBoulderLowerThird
                climber={focusedBoulderData.climber}
                score={focusedBoulderData.score}
                totalTops={focusedBoulderData.totalTops}
                totalZones={focusedBoulderData.totalZones}
                totalAttempts={focusedBoulderData.totalAttempts}
                totalScore={focusedBoulderData.totalScore}
                routeNumber={focusedBoulderData.routeNumber}
                competitionId={competition?.id}
                variant={lowerThirdVariant}
                flashEvent={flashEvent}
                categoryLabel={categoryBanner}
                roundLabel={roundBadge}
                showRouteBadge
              />
            )
          )}
        </div>
      )}
    </motion.div>
  )
}

function SplitScreenHud({
  layoutMode,
  cameraLut = null,
  category,
  competition,
  branding = {},
  sponsors = [],
  splitRoutes,
  getActiveClimberForRoute,
  focusedRoute = 1,
  boulderLeaderboard,
  speedLeaderboard = [],
  speedRound = 'qualification',
  climbers = [],
  focusedClimberId = null,
  roundBadge = 'FINAL',
  categoryBanner = '',
  raceState,
  flashEvent,
  hasHeaderBar,
  hasLowerThird,
  hasTicker,
  replay,
  timer,
  timerPosition,
  maskEmptySlots = true,
  isLoading = false,
  camera = null,
  isolatedPreview = false
}) {
  const topPad = hasHeaderBar || timer ? '64px' : '0px'
  const bottomPad = `${(hasLowerThird ? (category === 'speed' ? 116 : layoutMode === 'split-2' ? 116 : 112) : 0) + (hasTicker ? 48 : 0)}px`
  const splitStyle = { '--broadcast-split-top': topPad, '--broadcast-split-bottom': bottomPad }

  const pipDockedRows = useMemo(() => {
    if (category === 'boulder') return boulderLeaderboard || []
    if (speedRound === 'finals') {
      return (speedLeaderboard || []).map((match) => ({ id: match.id, match }))
    }
    return (speedLeaderboard || []).map((c) => ({
      id: c.climber_id || c.id,
      rank: c.rank || '-',
      name: c.name,
      scores: [],
      totalScore: c.total_time || 0,
      status: c.status
    }))
  }, [category, boulderLeaderboard, speedLeaderboard, speedRound])

  if (layoutMode === 'pip-leaderboard') {
    return (
      <motion.div
        key="hud-pip"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.35 }}
        className="pointer-events-none absolute broadcast-safe z-10 broadcast-split-hud flex flex-col gap-3"
        style={splitStyle}
      >
        {replay?.active && <ReplayLabel replay={replay} />}
        <div className="flex flex-1 min-h-0 gap-4 relative z-0">
          <div className="flex-1 relative z-0 broadcast-camera-cutout overflow-hidden">
            <BroadcastPlate tone="camera" className="relative z-10 w-full h-full flex flex-col justify-between p-3.5 overflow-hidden">
              {camera?.enabled && (
                <BroadcastCameraFeed
                  {...programCameraProps(camera)}
                  lutConfig={cameraLut}
                  mirror={Boolean(camera.mirror)}
                  previewOnly={isolatedPreview}
                  className="absolute inset-0 z-0 pointer-events-none"
                />
              )}
              <div className="relative z-10 flex flex-wrap items-center gap-2 drop-shadow-[0_3px_10px_rgba(2,8,28,0.65)]">
                <CategoryBannerPill label={categoryBanner || competition?.name || category.toUpperCase()} />
                <RoundBadgePill round={roundBadge} active={false} />
              </div>
            </BroadcastPlate>
          </div>

          <motion.div
            initial={{ x: 60, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 60, opacity: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="w-[460px] flex-shrink-0 relative z-10 min-h-0"
          >
            <BroadcastSidebarRail
              leaderboard={pipDockedRows}
              dockedTitle={category === 'speed' ? (speedRound === 'finals' ? 'SPEED FINAL' : 'SPEED STANDINGS') : 'LEADERBOARD'}
              category={category}
              maxRows={category === 'speed' ? (hasTicker ? 6 : 8) : (hasTicker ? 5 : 6)}
              climbers={climbers}
              focusedClimberId={focusedClimberId}
              sponsors={sponsors}
              branding={branding}
              competition={competition}
              roundBadge={roundBadge}
              isLoading={isLoading}
            />
          </motion.div>
        </div>
      </motion.div>
    )
  }

  const slotCount = layoutMode === 'split-4' ? 4 : layoutMode === 'split-3' ? 3 : 2
  const activeSlots = splitRoutes.slice(0, slotCount)
  const gridClass =
    slotCount === 4
      ? 'grid-cols-2 grid-rows-2'
      : slotCount === 3
      ? 'grid-cols-5 grid-rows-2'
      : 'grid-cols-2'

  return (
    <motion.div
      key={`hud-${layoutMode}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="pointer-events-none absolute broadcast-safe z-10 broadcast-split-hud flex flex-col gap-2.5"
      style={splitStyle}
    >
      {replay?.active && <ReplayLabel replay={replay} />}
      <div className={`min-h-0 flex-1 grid gap-[4px] bg-transparent p-0 ${gridClass}`}>
        {activeSlots.map((routeNum, idx) => {
          const slotData = category === 'boulder' ? getActiveClimberForRoute(routeNum) : null
          const isLaneA = idx === 0
          const speedClimber =
            category === 'speed' ? (isLaneA ? raceState?.laneA : raceState?.laneB) : null
          const slotStatus = slotData?.status || 'ON-MAT'
          const climberName =
            category === 'boulder'
              ? slotData?.climber?.name || null
              : extractCleanName(speedClimber?.athleteName) || (isLaneA ? 'LANE A' : 'LANE B')
          const bib = category === 'boulder' ? slotData?.climber?.bib_number : null
          const attempts = boulderAttempts(slotData?.score)
          const hasTop = slotData?.score?.reached_top === 1 || slotData?.score?.reached_top === true
          const hasZone = slotData?.score?.reached_zone === 1 || slotData?.score?.reached_zone === true
          const isDuplicatedByLowerThird =
            category === 'boulder' &&
            hasLowerThird &&
            Boolean(climberName) &&
            (Number(routeNum) === Number(focusedRoute) || (layoutMode === 'split-2' && idx < 2))
          const slotFlash =
            flashEvent?.discipline === 'boulder' && Number(flashEvent?.routeNumber) === Number(routeNum)
              ? flashEvent
              : null
          const spanClass = slotCount === 3 ? (idx === 0 ? 'col-span-3 row-span-2' : 'col-span-2') : ''
          const showStandbyDesign = category === 'boulder' && !climberName && maskEmptySlots
          const standbyNext = showStandbyDesign && climbers?.length > 0
            ? climbers[(idx + Number(routeNum) - 1) % climbers.length]
            : null

          return (
            <motion.div
              key={`${routeNum}-${idx}`}
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.36, delay: idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
              className={`relative min-h-0 flex flex-col justify-between border border-white/25 overflow-hidden bg-transparent p-3 ${spanClass}`}
              style={{ boxShadow: 'inset 0 0 0 1px rgba(10,15,29,0.55)' }}
            >
              {camera?.enabled && !showStandbyDesign && (
                <BroadcastCameraFeed
                  deviceId={idx === 1 ? (camera.cam2DeviceId || camera.deviceId) : camera.deviceId}
                  deviceLabel={idx === 1 ? (camera.cam2Label || camera.deviceLabel) : camera.deviceLabel}
                  streamUrl={idx === 1 ? (camera.cam2StreamUrl || '') : (camera.streamUrl || '')}
                  lutConfig={cameraLut}
                  mirror={Boolean(camera.mirror)}
                  previewOnly={isolatedPreview}
                  className="absolute inset-0 z-0"
                />
              )}
              {showStandbyDesign && (
                <SplitSlotStandbySlate
                  routeNum={routeNum}
                  nextClimber={standbyNext}
                  statusLabel={slotStatus === 'DONE' ? 'SELESAI' : 'MENUNGGU ROTASI'}
                  branding={branding}
                />
              )}

              {/* Compact Slanted Corner Telemetry Tags */}
              <div className="relative z-10 flex items-start justify-between gap-2">
                <motion.div
                  initial={{ x: -42, clipPath: 'inset(0 100% 0 0)', opacity: 0 }}
                  animate={{ x: 0, clipPath: 'inset(0 0% 0 0)', opacity: 1 }}
                  exit={{ x: -36, opacity: 0 }}
                  transition={{ duration: 0.46, delay: 0.12 + idx * 0.12, ease: [0.16, 1, 0.3, 1] }}
                  className="relative inline-flex max-w-[80%]"
                  style={{ filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.42))' }}
                >
                  <div
                    className="inline-flex h-[30px] items-center pl-3.5 pr-4 bc-data text-[11px] font-black tracking-[0.14em] uppercase"
                    style={{
                      background:
                        category === 'speed'
                          ? isLaneA
                            ? RIBBON_PALETTE.cobaltGrad
                            : 'linear-gradient(118deg, #EF4444 0%, #DC1C2E 52%, #B91C1C 100%)'
                          : RIBBON_PALETTE.goldGrad,
                      color: category === 'speed' ? '#FFFFFF' : '#1B2028',
                      clipPath: RIBBON_CLIPS.slantSm
                    }}
                  >
                    {category === 'speed' ? (isLaneA ? 'LANE A' : 'LANE B') : `B${routeNum}`}
                  </div>

                  <div
                    className="-ml-2 inline-flex h-[30px] items-center gap-2 pl-4 pr-5 text-white min-w-0"
                    style={{
                      background:
                        category === 'boulder' && (isDuplicatedByLowerThird || climberName)
                          ? RIBBON_PALETTE.cobaltGrad
                          : RIBBON_PALETTE.gunmetalGrad,
                      clipPath: RIBBON_CLIPS.slantSm
                    }}
                  >
                    {category === 'boulder' ? (
                      isDuplicatedByLowerThird ? (
                        <>
                          <span className="size-1.5 rounded-full bg-[#FFCA14] animate-pulse" aria-hidden="true" />
                          <span className="bc-data text-[11px] font-black uppercase tracking-[0.12em] text-white">
                            ON WALL
                          </span>
                        </>
                      ) : climberName ? (
                        <>
                          {bib && (
                            <span className="bc-data text-[11px] font-black text-[#FFCA14] tabular-nums">
                              #{String(bib).padStart(2, '0')}
                            </span>
                          )}
                          <span className="bc-data text-xs font-bold text-white truncate max-w-[200px]">
                            {climberName}
                          </span>
                        </>
                      ) : (
                        <span className="bc-data text-[11px] font-bold uppercase tracking-[0.12em] text-[#CBD5E1]">
                          {slotStatus === 'DONE' ? 'DONE' : 'STANDBY'}
                        </span>
                      )
                    ) : (
                      <span className="bc-data text-xs font-bold text-white truncate max-w-[200px]">
                        {climberName}
                      </span>
                    )}
                  </div>
                </motion.div>

                {category === 'boulder' && climberName ? (
                  <motion.div
                    initial={{ x: 36, clipPath: 'inset(0 0 0 100%)', opacity: 0 }}
                    animate={{ x: 0, clipPath: 'inset(0 0 0 0%)', opacity: 1 }}
                    exit={{ x: 32, opacity: 0 }}
                    transition={{ duration: 0.44, delay: 0.18 + idx * 0.12, ease: [0.16, 1, 0.3, 1] }}
                    className="inline-flex h-[30px] items-center gap-1.5 pl-4 pr-4 text-white bc-data text-[11px] font-bold tabular-nums"
                    style={{
                      background: RIBBON_PALETTE.gunmetalDarkGrad,
                      clipPath: RIBBON_CLIPS.slantSm,
                      filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.42))'
                    }}
                  >
                    <span className="tracking-[0.12em] text-[#CBD5E1]">
                      ATT <strong className="text-[#FFCA14] font-black">{attempts}</strong>
                    </span>
                    <span
                      className={`size-[18px] flex items-center justify-center text-[10px] font-black ${
                        hasZone
                          ? 'bg-[#FFCA14] text-[#1B2028]'
                          : 'bg-white/10 text-[#94A3B8]'
                      }`}
                    >
                      Z
                    </span>
                    <span
                      className={`size-[18px] flex items-center justify-center text-[10px] font-black ${
                        hasTop
                          ? 'bg-[#10B981] text-[#04150F]'
                          : 'bg-white/10 text-[#94A3B8]'
                      }`}
                    >
                      T
                    </span>
                  </motion.div>
                ) : category === 'speed' ? (
                  <motion.span
                    initial={{ x: 36, clipPath: 'inset(0 0 0 100%)', opacity: 0 }}
                    animate={{ x: 0, clipPath: 'inset(0 0 0 0%)', opacity: 1 }}
                    exit={{ x: 32, opacity: 0 }}
                    transition={{ duration: 0.44, delay: 0.18 + idx * 0.12, ease: [0.16, 1, 0.3, 1] }}
                    className="inline-flex h-[30px] items-center pl-4 pr-4 text-white bc-data text-sm font-black tabular-nums"
                    style={{
                      background: RIBBON_PALETTE.gunmetalDarkGrad,
                      clipPath: RIBBON_CLIPS.slantSm,
                      filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.42))'
                    }}
                  >
                    {formatSpeedResult(speedClimber?.finalDuration, speedClimber?.status)}
                  </motion.span>
                ) : null}
              </div>

              {/* Slot-local TOP / ZONE flash ribbon or bottom standby pill */}
              {category === 'boulder' && !climberName && !maskEmptySlots && (
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <BroadcastPlate as="span" tone="obsidian" className="broadcast-pill !py-1 !px-3 !text-[10px]">
                    BOULDER {routeNum} · {slotStatus === 'DONE' ? 'SELESAI' : 'MENUNGGU ROTASI'}
                  </BroadcastPlate>
                </div>
              )}
              <AnimatePresence>
                {slotFlash && (
                  <motion.div
                    initial={{ y: 16, opacity: 0, scale: 0.94 }}
                    animate={{ y: 0, opacity: 1, scale: 1 }}
                    exit={{ y: -10, opacity: 0 }}
                    className={`relative z-10 mx-auto mb-2 px-5 py-1.5 bc-display font-black italic text-sm tracking-[0.14em] uppercase border border-white/25 shadow-lg ${
                      slotFlash.type === 'TOP'
                        ? 'bg-[#10B981] text-[#04150F]'
                        : 'bg-[#F59E0B] text-[#090D16]'
                    }`}
                  >
                    {slotFlash.type}! — ATTEMPT {slotFlash.attempts}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )
        })}
      </div>

      {/* Persistent Scoreboard Matrix Strip (hidden when Lower Third already occupies bottom band) */}
      {!hasLowerThird && category === 'boulder' && boulderLeaderboard.length > 0 && (
        <div
          className="border border-white/15 border-l-[3px] border-l-[#F59E0B] px-4 py-2 flex items-center gap-4 overflow-hidden text-white"
          style={{
            background: 'linear-gradient(180deg, #131B2E 0%, #0A0F1D 100%)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14), 0 6px 20px rgba(5,9,20,0.36)'
          }}
        >
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="px-2.5 py-0.5 bg-[#F59E0B] text-[#090D16] bc-data text-[10px] font-black uppercase tracking-[0.16em]">
              TOP LEADERS
            </span>
          </div>
          <div className="grid grid-cols-5 items-center gap-3 flex-1 min-w-0">
            {boulderLeaderboard.slice(0, 5).map((c) => {
              const tops = (c.scores || []).filter((s) => s.isTop).length
              const zones = (c.scores || []).filter((s) => s.isZone).length
              return (
                <div key={c.id} className="flex min-w-0 items-center gap-2 text-sm text-white">
                  <span className="bc-data font-bold tabular-nums text-[#F59E0B]">
                    {c.rank}.
                  </span>
                  <span className="broadcast-name text-white truncate">
                    {c.name}
                  </span>
                  <span className="px-1.5 py-0.5 bg-white/10 border border-white/15 text-[#F4F5F7] bc-data text-[11px] font-bold tabular-nums flex-shrink-0">
                    {tops}T {zones}Z
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </motion.div>
  )
}

function SpeedLowerThirdContent({ raceState, competition, climbers, speedRound }) {
  const rawNameA = raceState?.laneA?.athleteName || ''
  const rawNameB = raceState?.laneB?.athleteName || ''
  const isIdlePreview = !rawNameA && !rawNameB && Array.isArray(climbers) && climbers.length >= 1
  const previewA = isIdlePreview ? climbers[0] : null
  const previewB = isIdlePreview ? (climbers[1] || null) : null
  const nameA = rawNameA || previewA?.name || ''
  const nameB = rawNameB || previewB?.name || ''

  const findTeam = (fullName, laneTeam) => {
    if (extractParenTeam(fullName)) return extractParenTeam(fullName)
    if (laneTeam) return laneTeam
    const clean = extractCleanName(fullName)
    if (!clean || !climbers.length) return null
    return climbers.find((c) => extractCleanName(c.name) === clean)?.team || null
  }

  const [isAWinner, isBWinner] = getSpeedWinners(raceState)

  const getReaction = (laneKey) => {
    if (!raceState?.globalStartTime || !raceState[laneKey]?.startTime) return null
    return formatReactionTime((raceState[laneKey].startTime - raceState.globalStartTime) / 1000)
  }

  return (
    <SoloRayaSpeedLowerThird
      climberA={{
        name: extractCleanName(nameA),
        team: findTeam(nameA, raceState?.laneA?.team || previewA?.team),
        result: formatSpeedResult(raceState?.laneA?.finalDuration, raceState?.laneA?.status),
        status: raceState?.laneA?.status,
        runningSince: raceState?.laneA?.startTime || raceState?.globalStartTime || null,
        reactionFormatted: getReaction('laneA'),
        isWinner: isAWinner,
        isNextPreview: Boolean(previewA)
      }}
      climberB={{
        name: extractCleanName(nameB),
        team: findTeam(nameB, raceState?.laneB?.team || previewB?.team),
        result: formatSpeedResult(raceState?.laneB?.finalDuration, raceState?.laneB?.status),
        status: raceState?.laneB?.status,
        runningSince: raceState?.laneB?.startTime || raceState?.globalStartTime || null,
        reactionFormatted: getReaction('laneB'),
        isWinner: isBWinner,
        isNextPreview: Boolean(previewB)
      }}
      categoryLabel={broadcastCategoryTitle(competition?.name, 'SPEED CLIMBING')}
      roundLabel={normalizeRoundLabel(speedRound || competition?.status || 'QUALIFICATION')}
    />
  )
}

function SpeedLowerThirdWrapper({ raceState, competition, climbers, speedRound, hasTicker }) {
  return (
    <motion.div
      key="speed-lower-third"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ clipPath: 'inset(0 50% 0 50%)', opacity: 0, transition: { duration: 0.3, ease: [0.4, 0, 1, 1] } }}
      className={`fixed broadcast-left broadcast-right z-20 mx-auto max-w-[1560px] ${hasTicker ? 'broadcast-stage-with-ticker' : 'broadcast-bottom'}`}
    >
      <SpeedLowerThirdContent
        raceState={raceState}
        competition={competition}
        climbers={climbers}
        speedRound={speedRound}
      />
    </motion.div>
  )
}

function ReplayViewportFrame({ mode = 'replay', fullSafe = false }) {
  const isHighlight = mode === 'highlight'
  const color = isHighlight ? '#F5C542' : '#DC2626'
  const posClass = fullSafe ? 'fixed broadcast-safe' : 'absolute inset-3'
  // Chamfered L-shaped corner brackets only; the centre of the frame stays untouched.
  const bracket = (v, h) => ({
    position: 'absolute',
    [v]: 0,
    [h]: 0,
    width: 56,
    height: 56,
    [`border${v === 'top' ? 'Top' : 'Bottom'}`]: `4px solid ${color}`,
    [`border${h === 'left' ? 'Left' : 'Right'}`]: `4px solid ${color}`,
    filter: `drop-shadow(0 0 6px ${color}99)`
  })
  const tick = (side) => ({
    position: 'absolute',
    [side]: 0,
    left: '50%',
    transform: 'translateX(-50%)',
    width: 120,
    height: 3,
    background: `linear-gradient(90deg, transparent, ${color}, transparent)`
  })

  return (
    <motion.div
      key="replay-viewport-frame"
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
      style={{ willChange: 'transform, opacity' }}
      className={`pointer-events-none ${posClass} z-20`}
      aria-hidden="true"
    >
      <span style={bracket('top', 'left')} />
      <span style={bracket('top', 'right')} />
      <span style={bracket('bottom', 'left')} />
      <span style={bracket('bottom', 'right')} />
      <span style={tick('top')} />
      <span style={tick('bottom')} />
    </motion.div>
  )
}

function ReplayLabel({ replay }) {
  const isHighlight = replay?.mode === 'highlight'
  const isRecap = Number(replay?.recapTotal) > 1 && Number(replay?.recapCurrent) > 0
  const durationSec = Math.max(0, Number(replay?.durationSec) || 0)
  const [elapsedSec, setElapsedSec] = useState(0)

  useEffect(() => {
    const startTs = Number(replay?.clipTimestamp) || Date.now()
    const update = () => {
      setElapsedSec(Math.max(0, (Date.now() - startTs) / 1000))
    }
    update()
    const timer = setInterval(update, 100)
    return () => clearInterval(timer)
  }, [replay?.clipTimestamp, replay?.active])

  const totalTenths = Math.max(0, Math.floor(elapsedSec * 10))
  const tcMins = Math.floor(totalTenths / 600)
  const tcSecs = Math.floor((totalTenths % 600) / 10)
  const tcTenths = totalTenths % 10
  const formattedTimecode = `${String(tcMins).padStart(2, '0')}:${String(tcSecs).padStart(2, '0')}.${tcTenths}`
  const titleText = isRecap
    ? `REKAP ${replay.recapCurrent}/${replay.recapTotal}`
    : replay?.label || (isHighlight ? 'HIGHLIGHT MOMENT' : 'INSTANT REPLAY')

  const accent = isHighlight ? '#FFCA14' : '#DC1C2E'
  const chipBase = 'inline-flex items-center gap-1.5 px-5 py-1.5 bc-data text-xs font-black uppercase tracking-[0.14em] text-white'

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="inline-flex flex-col items-stretch" style={{ filter: 'drop-shadow(0 6px 14px rgba(0,0,0,0.45))' }}>
        <div className="flex items-stretch gap-1">
          {/* Primary tag: REC / REPLAY style (White plate on Gold offset backing) */}
          <div className="relative inline-flex">
            <span
              aria-hidden="true"
              className="absolute inset-0 bg-[#FFCA14] translate-x-[3px] translate-y-[3px]"
              style={{ clipPath: RIBBON_CLIPS.slantSm }}
            />
            <div
              className="relative overflow-hidden flex items-center gap-2.5 px-5 py-2"
              style={{
                background: isHighlight ? RIBBON_PALETTE.goldGrad : RIBBON_PALETTE.white,
                clipPath: RIBBON_CLIPS.slantSm,
                color: '#1B2028'
              }}
            >
              <span className="relative size-2 rounded-full animate-pulse" style={{ backgroundColor: isHighlight ? '#1B2028' : '#EF4444' }} />
              <span className="relative bc-display text-[16px] font-black italic tracking-[0.14em] uppercase leading-none">
                {titleText}
              </span>
            </div>
          </div>

          {replay?.speedLabel && (
            <span
              className={chipBase}
              style={{ background: RIBBON_PALETTE.cobaltGrad, clipPath: RIBBON_CLIPS.slantSm }}
            >
              <span>{replay.speedLabel}</span>
              <span className="px-1.5 py-0.5 bg-white/15 text-[#FFCA14]">0.5×</span>
            </span>
          )}

          <span
            className={`${chipBase} tabular-nums`}
            style={{ background: RIBBON_PALETTE.gunmetalGrad, clipPath: RIBBON_CLIPS.slantSm }}
          >
            <span className="text-[10px] text-[#FFCA14]">{isHighlight ? 'HLT' : 'RPL'}</span>
            <span className="text-sm font-bold tracking-normal">
              {formattedTimecode}
            </span>
          </span>

          {durationSec > 0 && (
            <span
              className={`${chipBase} tabular-nums`}
              style={{ background: RIBBON_PALETTE.gunmetalDarkGrad, clipPath: RIBBON_CLIPS.slantSm }}
            >
              <span className="text-sm font-bold tracking-normal">
                {durationSec.toFixed(durationSec % 1 ? 1 : 0)}s
              </span>
            </span>
          )}

          {replay?.metricLabel && (
            <span
              className={chipBase}
              style={{ background: 'linear-gradient(118deg, #34D399 0%, #10B981 52%, #059669 100%)', color: '#04150F', clipPath: RIBBON_CLIPS.slantSm }}
            >
              <span>{replay.metricLabel}</span>
            </span>
          )}
        </div>

        {/* Replay progress / scan track */}
        <div className="mt-1.5 h-[3px] w-full bg-black/60 overflow-hidden">
          {durationSec > 0 ? (
            <motion.div
              key={`rpl-prog-${replay?.clipTimestamp || durationSec}`}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: durationSec, ease: 'linear' }}
              style={{ transformOrigin: 'left', willChange: 'transform', background: `linear-gradient(90deg, #0E63D9, #FFCA14, #FFFFFF)` }}
              className="h-full w-full"
            />
          ) : (
            <div
              className="h-full w-1/3 replay-scan-indicator"
              style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }}
            />
          )}
        </div>
      </div>

      {replay?.sublabel && (
        <motion.div
          initial={{ x: -16, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ delay: 0.08, duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="flex items-center gap-2.5 pl-5 pr-6 py-1.5 text-white"
          style={{
            background: RIBBON_PALETTE.cobaltGrad,
            clipPath: RIBBON_CLIPS.slantSm
          }}
        >
          <span className="bc-data text-xs sm:text-sm font-bold text-white uppercase tracking-[0.14em]">{replay.sublabel}</span>
        </motion.div>
      )}
    </div>
  )
}

function ReplayBadge({ replay, hasHeaderBar }) {
  return (
    <motion.div
      key="replay-badge"
      initial={{ x: -36, opacity: 0, scale: 0.96 }}
      animate={{ x: 0, opacity: 1, scale: 1 }}
      exit={{ x: -28, opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
      style={{ willChange: 'transform, opacity' }}
      className={`fixed broadcast-left z-30 ${hasHeaderBar ? 'top-[128px]' : 'broadcast-top'}`}
    >
      <ReplayLabel replay={replay} />
    </motion.div>
  )
}

function BoulderTimerWidget({ timer, position, hasHeaderBar, hasTicker }) {
  // Top-right aligns flush with top-left ChampionshipCornerBug (same baseline 54px); only top-left offsets below it
  const offset = position === 'top-left' && hasHeaderBar
    ? 'top-[130px]'
    : position.startsWith('bottom') && hasTicker ? 'broadcast-stage-with-ticker' : ''
  const enterX = position.endsWith('left') ? -64 : 64

  return (
    <motion.div
      key="boulder-timer-widget"
      initial={{ x: enterX, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: enterX, opacity: 0, transition: { duration: 0.28, ease: [0.4, 0, 1, 1] } }}
      transition={{ duration: 0.44, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
      className={`fixed ${broadcastPosition(position)} ${offset} z-20`}
    >
      <SoloRayaTimerCard timerState={timer} />
    </motion.div>
  )
}

function BroadcastFlashBanner({ event, climbers }) {
  const matchedClimber = climbers?.find((c) => Number(c.id) === Number(event.climberId))
  const name = event.athleteName || matchedClimber?.name || `ROUTE ${event.routeNumber || ''}`
  const isTop = event.type === 'TOP'
  const isZone = event.type === 'ZONE'

  return (
    <motion.div
      key={`flash-${event.timestamp}`}
      initial={{ y: -40, opacity: 0, scale: 0.9 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      exit={{ y: -30, opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      className="fixed top-[126px] left-1/2 -translate-x-1/2 z-40"
    >
      <div style={{ filter: 'drop-shadow(0 8px 18px rgba(0,0,0,0.45))' }}>
        <div className="flex items-stretch">
          <span
            className="flex items-center pl-6 pr-7 py-2.5 bc-display text-base font-black italic uppercase tracking-[0.14em]"
            style={{
              background: isTop
                ? 'linear-gradient(118deg, #34D399 0%, #10B981 52%, #059669 100%)'
                : isZone
                ? RIBBON_PALETTE.goldGrad
                : 'linear-gradient(118deg, #EF4444 0%, #DC1C2E 52%, #B91C1C 100%)',
              color: isTop ? '#04150F' : isZone ? '#1B2028' : '#FFFFFF',
              clipPath: RIBBON_CLIPS.slantBoth
            }}
          >
            {event.type}!
          </span>
          <div
            className="-ml-2.5 flex items-center gap-4 pl-7 pr-7 py-2 text-white"
            style={{ background: RIBBON_PALETTE.cobaltGrad, clipPath: RIBBON_CLIPS.slantBoth }}
          >
            <div>
              <div className="bc-display text-lg font-black uppercase leading-tight text-white">
                {extractCleanName(name)}
              </div>
              <div className="bc-data text-xs font-bold tracking-[0.14em] text-[#FFCA14] uppercase">
                {event.discipline === 'speed'
                  ? `LANE ${event.lane} · ${event.value}`
                  : `BOULDER ${event.routeNumber} · ATTEMPT ${event.attempts}`}
              </div>
            </div>
            <RibbonSlashes count={3} color="#FFFFFF" className="h-7" />
          </div>
        </div>
      </div>
    </motion.div>
  )
}

function ObservationHud({
  competition,
  boulderTimer,
  climbers,
  splitRoutes,
  focusedRoute,
  hasTicker,
  categoryBanner,
  roundBadge
}) {
  const routes = (splitRoutes && splitRoutes.length ? splitRoutes : [1, 2, 3, 4]).slice(0, 4)
  return (
    <motion.div
      key="hud-observation"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className={`pointer-events-none absolute broadcast-safe z-10 flex flex-col justify-between gap-3 ${
        hasTicker ? 'pb-14' : 'pb-2'
      }`}
    >
      {/* Top Row: Timer & Observation Pill aligned on Right (Corner Bug occupies Top-Left cleanly) */}
      <div className="flex items-start justify-end gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <CategoryBannerPill label={categoryBanner || competition?.name || 'BOULDER'} />
          <RoundBadgePill round={roundBadge} />
          <RoundPhasePill phase="observation" />
        </div>
        <SoloRayaTimerCard timerState={boulderTimer} />
      </div>

      {/* Bottom Floating Bar: Zero Wireframe Outline over Live Footage */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {routes.map((r) => (
            <BroadcastPlate
              key={r}
              as="span"
              tone={Number(r) === Number(focusedRoute) ? 'cobalt' : 'obsidian'}
              className="broadcast-pill !py-2"
            >
              PROBLEM B{r}
            </BroadcastPlate>
          ))}
        </div>
        {climbers?.length > 0 && (
          <BroadcastPlate as="span" tone="obsidian" className="broadcast-pill !py-2">
            {climbers.length} ATLET • MODE OBSERVASI JALUR
          </BroadcastPlate>
        )}
      </div>
    </motion.div>
  )
}

export default MasterStageOverlay
