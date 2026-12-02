import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { io } from '../utils/realtimeSocket'
import { AnimatePresence, motion, MotionConfig } from 'framer-motion'
import { RotateCcw, Star, Radio } from 'lucide-react'
import OverlayLayout from '../components/OverlayLayout'
import {
  COBALT,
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
  ChampionshipHeaderBar,
  ChampionshipCornerBug,
  SoloRayaBoulderLowerThird,
  SoloRayaSpeedLowerThird,
  SoloRayaTimerCard,
  SoloRayaDockedLeaderboard,
  SoloRayaFullLeaderboardCard,
  StartListOverlayCard,
  PodiumCelebrationCard,
  GeneratedIntroSlate,
  GeneratedSponsorBoard,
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
      durationSec: 12,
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
    replay: { active: false, mode: 'replay', label: 'REPLAY', sublabel: '', speedLabel: 'SLOW-MO', savedPath: '', clipTimestamp: null, durationSec: 0 }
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
function MasterStageOverlay() {
  const [searchParams] = useSearchParams()
  const previewMode = searchParams.get('preview') === 'true'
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
  const [instantSwap, setInstantSwap] = useState(false)
  const [sceneKey, setSceneKey] = useState(0)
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

  const socketRef = useRef(null)
  const boulderSocketRef = useRef(null)
  const lastStingerNonceRef = useRef(0)
  const lastEphemeralStingerRef = useRef('')
  const lastStingerFiredAtRef = useRef(0)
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
    const socket = io()
    socketRef.current = socket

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
      prevReplayActiveRef.current = Boolean(nextState?.layers?.replay?.active)
      setStageState((prev) => ({
        ...prev,
        ...nextState,
        boulderRotation: { ...prev.boulderRotation, ...(nextState.boulderRotation || {}) },
        branding: { ...prev.branding, ...(nextState.branding || {}) },
        layers: { ...prev.layers, ...(nextState.layers || {}) },
        stinger: { ...prev.stinger, ...(nextState.stinger || {}) }
      }))
    }

    const triggerStingerCurtain = (stingerObj) => {
      if (!stingerObj) return 0
      const spd = stingerObj.speed
      const isReplayWipe = stingerObj.style === 'replay-wipe'
      const totalMs = isReplayWipe
        ? (spd === 'fast' ? 780 : spd === 'cinematic' ? 1420 : 1080)
        : (spd === 'fast' ? 600 : spd === 'cinematic' ? 1320 : 920)
      if (stingerTimerRef.current) clearTimeout(stingerTimerRef.current)
      lastStingerFiredAtRef.current = Date.now()
      setActiveStinger({ ...stingerObj, key: stingerObj.ephemeralId || stingerObj.nonce || Date.now() })
      stingerTimerRef.current = setTimeout(() => setActiveStinger(null), totalMs)
      if (isReplayWipe) {
        return spd === 'fast' ? 230 : spd === 'cinematic' ? 460 : 340
      }
      return spd === 'fast' ? 195 : spd === 'cinematic' ? 430 : 300
    }

    socket.on('broadcast-state', (nextState) => {
      if (!nextState) return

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
        if (pendingSwapTimerRef.current) {
          clearTimeout(pendingSwapTimerRef.current)
          pendingSwapTimerRef.current = null
        }
        if (replaySwapTimerRef.current) {
          clearTimeout(replaySwapTimerRef.current)
          replaySwapTimerRef.current = null
          replayCommitRef.current = null
        }
        lastStingerNonceRef.current = nextState.stinger.nonce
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
              ? (replayLayer.sublabel || (isHighlightMode ? 'MOMEN PILIHAN' : 'SLOW MOTION • 0.5×'))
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
      })
      .catch(() => {
        hasLoadedInitialStateRef.current = true
      })

    fetchSponsors()

    const bSocket = io('/boulder')
    boulderSocketRef.current = bSocket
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
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current)
      if (stingerTimerRef.current) clearTimeout(stingerTimerRef.current)
      if (pendingSwapTimerRef.current) clearTimeout(pendingSwapTimerRef.current)
      if (replaySwapTimerRef.current) clearTimeout(replaySwapTimerRef.current)
      if (instantSwapRafRef.current) cancelAnimationFrame(instantSwapRafRef.current)
      window.removeEventListener('obsSourceVisibleChanged', onObsChange)
      window.removeEventListener('obsSourceActiveChanged', onObsChange)
      socket.disconnect()
      bSocket.disconnect()
    }
  }, [fetchSponsors])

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
      const routeScores = boulderRouteScores[routeNum] || {}
      const explicitId = stageState.boulderRotation?.routeAssignments?.[routeNum]
      if (explicitId) {
        const assigned = climbers.find((c) => Number(c.id) === Number(explicitId))
        if (assigned) return { climber: assigned, score: routeScores[assigned.id] || null, status: 'ON-MAT' }
      }

      // Sequential Finals format ('rotation-single'): only focused route shows active athlete; other walls wait cleanly
      if (stageState.boulderFormat !== 'concurrent') {
        const activeRoute = Number(stageState.boulderFocusRoute || 1)
        if (Number(routeNum) !== activeRoute) {
          return { climber: null, score: null, status: 'WAITING' }
        }
        if (stageState.boulderFocusMode === 'climber' && stageState.boulderFocusClimberId) {
          const locked = climbers.find((c) => Number(c.id) === Number(stageState.boulderFocusClimberId))
          if (locked) return { climber: locked, score: routeScores[locked.id] || null, status: 'ON-MAT' }
        }
      }

      // Collect unfinalized climbers for this route without cloning the exact same athlete onto every concurrent wall
      const unfinalized = climbers.filter((c) => {
        const s = routeScores[c.id]
        return !s || !(s.is_finalized === 1 || s.is_finalized === true)
      })
      if (unfinalized.length > 0) {
        if (stageState.boulderFormat === 'concurrent') {
          const routeIdx = Math.max(0, (stageState.splitRoutes || [1, 2, 3, 4]).indexOf(Number(routeNum)))
          const candidate = unfinalized[routeIdx]
          if (candidate) {
            return { climber: candidate, score: routeScores[candidate.id] || null, status: 'ON-MAT' }
          }
          return { climber: null, score: null, status: 'WAITING' }
        }
        const first = unfinalized[0]
        return { climber: first, score: routeScores[first.id] || null, status: 'ON-MAT' }
      }

      if (stageState.boulderFormat === 'concurrent') {
        return { climber: null, score: null, status: 'DONE' }
      }
      const last = climbers[climbers.length - 1]
      return { climber: last, score: routeScores[last.id] || null, status: 'DONE' }
    },
    [
      climbers,
      boulderRouteScores,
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

  const { layers, layoutMode, branding } = stageState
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
    : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
  const layoutExitTransition = instantSwap
    ? { duration: 0 }
    : { duration: 0.13, ease: [0.4, 0, 1, 1] }

  return (
    <MotionConfig reducedMotion="user">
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
          <div key={sceneKey} className="absolute inset-0 pointer-events-none">
          {/* 0. LIVESTREAM DATA SYNC INDICATOR (Shown smoothly while fetching/switching event) */}
          <AnimatePresence>
            {isLoadingData && !hasBlockingModal && (
              <motion.div
                key="stage-sync-indicator"
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-none fixed top-2 left-1/2 -translate-x-1/2 z-40"
              >
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#041029]/95 border border-sky-400/45 text-white shadow-xl backdrop-blur-md">
                  <span className="size-3 rounded-full border-2 border-sky-400/30 border-t-sky-300 animate-spin" />
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-sky-100">
                    Memuat Data Siaran...
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 1. UNIFIED ACTIVE STAGE LAYOUT SLOT (mode="wait" prevents overlapping exits/enters) */}
          <AnimatePresence mode="wait" initial={false}>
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
                  isLoading={isLoadingData}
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
                />
              </motion.div>
            )}
          </AnimatePresence>

          {/* 2. COMPACT BROADCAST CORNER BUG FOR CAMERA MODES (Non-Frame, No Full-Width White Strip Blocking Video) */}
          <AnimatePresence>
            {!isFrameMode && !hasBlockingModal && !showIntroSlate && hasHeader && !layers.bumper?.visible && (
              <motion.div
                key="top-corner-bug"
                initial={{ x: -24, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -24, opacity: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="fixed broadcast-top broadcast-left z-20"
              >
                <ChampionshipCornerBug branding={branding} isLive={!isReplay} />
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

          {/* 6. BOULDER LIVE TIMER (Non-Frame Modes) */}
          <AnimatePresence>
            {!isFrameMode && !isObservationMode && !showsSplitHud && showTimer && (
              <BoulderTimerWidget
                timer={boulderTimer}
                position={layers.timer?.position || 'top-right'}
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
                  key="boulder-lt-wrap"
                  initial={{ y: 70, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 70, opacity: 0 }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  className={`fixed broadcast-left broadcast-right z-20 flex flex-col items-center gap-2 ${layers.ticker?.visible ? 'broadcast-stage-with-ticker' : 'broadcast-bottom'}`}
                >
                  <div className="w-full max-w-6xl flex items-center gap-2">
                    <CategoryBannerPill label={autoCategoryBanner} />
                    <RoundBadgePill round={autoRoundBadge} />
                    <RoundPhasePill phase={roundPhase} />
                  </div>
                  {focusedBoulderData && (
                    <div className="w-full max-w-6xl"><SoloRayaBoulderLowerThird
                      climber={focusedBoulderData.climber}
                      score={focusedBoulderData.score}
                      totalTops={focusedBoulderData.totalTops}
                      totalZones={focusedBoulderData.totalZones}
                      totalAttempts={focusedBoulderData.totalAttempts}
                      totalScore={focusedBoulderData.totalScore}
                      routeNumber={focusedBoulderData.routeNumber}
                      competitionId={effectiveCompetitionId}
                      showRouteBadge
                    /></div>
                  )}
                </motion.div>
              )
            )}
          </AnimatePresence>

          {/* 10. UNIFIED BLOCKING SLATE / MODAL OVERLAY (mode="wait" prevents overlapping modals) */}
          <AnimatePresence mode="wait">
            {activeModalKey === 'leaderboard' && (
              <motion.div
                key="stage-leaderboard"
                initial={{ opacity: 0, scale: 0.97, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0, transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] } }}
                exit={{ opacity: 0, scale: 0.98, y: 8, transition: { duration: 0.14, ease: [0.4, 0, 1, 1] } }}
                className={`fixed broadcast-safe z-20 flex items-center justify-center ${hasHeader ? 'pt-[72px]' : ''} ${layers.ticker?.visible ? 'pb-12' : ''}`}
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
                initial={{ opacity: 0, scale: 0.97, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0, transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] } }}
                exit={{ opacity: 0, scale: 0.98, y: 8, transition: { duration: 0.14, ease: [0.4, 0, 1, 1] } }}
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
                initial={{ opacity: 0, scale: 0.97, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0, transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] } }}
                exit={{ opacity: 0, scale: 0.98, y: 8, transition: { duration: 0.14, ease: [0.4, 0, 1, 1] } }}
                className={`fixed broadcast-safe z-20 flex items-center justify-center ${hasHeader ? 'pt-[72px]' : ''} ${layers.ticker?.visible ? 'pb-12' : ''}`}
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
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.22 } }}
                exit={{ opacity: 0, transition: { duration: 0.14 } }}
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
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.22 } }}
                exit={{ opacity: 0, transition: { duration: 0.14 } }}
                className="fixed inset-0 z-30"
              >
                <BreakBumperOverlay bumper={layers.bumper} sponsors={sponsors} branding={branding} />
              </motion.div>
            )}

            {activeModalKey === 'intro-slate' && (
              <motion.div
                key="stage-intro-slate"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.24 } }}
                exit={{ opacity: 0, transition: { duration: 0.16 } }}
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
          </div>

          {/* 13. HTML5 STINGER TRANSITION CURTAIN (Kept outside sceneKey so OBS pulses never cut off an active stinger) */}
          <AnimatePresence>
            {activeStinger && <StingerTransition stinger={activeStinger} branding={branding} />}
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
  isLoading = false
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
      <div className="broadcast-stage-camera broadcast-camera-cutout">
        <BroadcastPlate tone="camera" className="relative z-10 flex h-full w-full min-h-0 flex-col">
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
      </div>
      <div className="broadcast-stage-dock">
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
      </div>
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
  isLoading = false
}) {
  const topPad = hasHeaderBar || timer ? '72px' : '0px'
  const bottomPad = `${(hasLowerThird ? (category === 'speed' ? 116 : 124) : 0) + (hasTicker ? 48 : 0)}px`
  const splitStyle = { '--broadcast-split-top': topPad, '--broadcast-split-bottom': bottomPad }
  const timerOnLeft = timerPosition?.endsWith('left')
  const timerOnBottom = timerPosition?.startsWith('bottom')
  const timerRail = timer && (
    <div className={`broadcast-split-rail ${timerOnLeft ? '!justify-start' : ''}`}>
      <SoloRayaTimerCard timerState={timer} />
    </div>
  )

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
        {!timerOnBottom && timerRail}
        <div className="flex flex-1 min-h-0 gap-4 relative z-0">
          <div className="flex-1 relative z-0 broadcast-camera-cutout">
            <BroadcastPlate tone="camera" className="relative z-10 w-full h-full flex flex-col justify-between p-3.5">
              <div className="flex flex-wrap items-center gap-2 drop-shadow-[0_3px_10px_rgba(2,8,28,0.65)]">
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
        {timerOnBottom && timerRail}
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
      initial={{ opacity: 0, scale: 0.99 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.99 }}
      transition={{ duration: 0.35 }}
      className="pointer-events-none absolute broadcast-safe z-10 broadcast-split-hud flex flex-col gap-2.5"
      style={splitStyle}
    >
      {replay?.active && <ReplayLabel replay={replay} />}
      {!timerOnBottom && timerRail}
      <div className={`min-h-0 flex-1 grid gap-1.5 bg-[#040B1F]/70 p-1.5 rounded-lg border border-sky-300/25 shadow-2xl ${gridClass}`}>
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
            category === 'boulder' && hasLowerThird && Number(routeNum) === Number(focusedRoute)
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
            <div
              key={`${routeNum}-${idx}`}
              className={`relative min-h-0 flex flex-col justify-between rounded border border-sky-200/25 overflow-hidden bg-transparent p-3 ${spanClass}`}
            >
              {showStandbyDesign && (
                <SplitSlotStandbySlate
                  routeNum={routeNum}
                  nextClimber={standbyNext}
                  statusLabel={slotStatus === 'DONE' ? 'SELESAI' : 'MENUNGGU ROTASI'}
                  branding={branding}
                />
              )}

              {/* Compact International Corner Telemetry Tag */}
              <div className="relative z-10 flex items-start justify-between gap-2">
                <div className="broadcast-plate-wrap !w-auto max-w-[85%]">
                  <div
                    className="inline-flex items-center gap-2 px-3 py-1.5 text-white shadow"
                    style={{
                      background: 'linear-gradient(180deg, rgba(13,38,108,0.94) 0%, rgba(5,16,48,0.96) 100%)',
                      clipPath: 'polygon(0 0, 100% 0, calc(100% - 10px) 100%, 0 100%)',
                      borderLeft: category === 'speed' ? (isLaneA ? '4px solid #EF4444' : '4px solid #0EA5E9') : '4px solid #38BDF8'
                    }}
                  >
                    <span className="text-[11px] font-black tracking-wider uppercase text-sky-300">
                      {category === 'speed' ? (isLaneA ? 'LANE A' : 'LANE B') : `B${routeNum}`}
                    </span>

                    {category === 'boulder' ? (
                      isDuplicatedByLowerThird ? (
                        <span className="text-xs font-extrabold uppercase tracking-wide text-white">
                          LIVE FOCUS
                        </span>
                      ) : climberName ? (
                        <>
                          {bib && (
                            <span className="text-xs font-black text-amber-300 tabular-nums" style={{ fontFamily: "'Chakra Petch', monospace" }}>
                              #{String(bib).padStart(2, '0')}
                            </span>
                          )}
                          <span className="text-xs font-bold text-white truncate max-w-[210px]">
                            {climberName}
                          </span>
                        </>
                      ) : (
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                          {slotStatus === 'DONE' ? 'DONE' : 'STANDBY'}
                        </span>
                      )
                    ) : (
                      <span className="text-xs font-bold text-white truncate max-w-[200px]">
                        {climberName}
                      </span>
                    )}
                  </div>
                </div>

                {category === 'boulder' && climberName ? (
                  <div className="broadcast-plate-wrap !w-auto">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#051030]/90 border border-sky-300/30 text-[11px] font-black text-white tabular-nums">
                      <span>ATT {attempts}</span>
                      {hasZone && <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[#06184D]">ZONE</span>}
                      {hasTop && <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-white">TOP</span>}
                    </div>
                  </div>
                ) : category === 'speed' ? (
                  <div className="broadcast-plate-wrap !w-auto">
                    <span
                      className="px-2.5 py-1 rounded bg-[#051030]/90 border border-sky-300/30 text-sm font-black text-white tabular-nums"
                      style={{ fontFamily: "'Chakra Petch', monospace" }}
                    >
                      {formatSpeedResult(speedClimber?.finalDuration, speedClimber?.status)}
                    </span>
                  </div>
                ) : null}
              </div>

              {/* Slot-local TOP / ZONE flash pill or bottom standby pill */}
              {category === 'boulder' && !climberName && !maskEmptySlots && (
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <BroadcastPlate as="span" tone="obsidian" className="broadcast-pill !py-1 !px-3 !text-[10px]">
                    BOULDER {routeNum} • {slotStatus === 'DONE' ? 'SELESAI' : 'MENUNGGU ROTASI'}
                  </BroadcastPlate>
                </div>
              )}
              <AnimatePresence>
                {slotFlash && (
                  <motion.div
                    initial={{ y: 16, opacity: 0, scale: 0.92 }}
                    animate={{ y: 0, opacity: 1, scale: 1 }}
                    exit={{ y: -10, opacity: 0 }}
                    className={`relative z-10 mx-auto mb-2 px-5 py-1.5 rounded-full font-black italic text-sm tracking-widest uppercase shadow-xl border-2 ${
                      slotFlash.type === 'TOP'
                        ? 'bg-emerald-500 text-white border-white'
                        : 'bg-amber-400 text-[#06184D] border-[#0A2472]'
                    }`}
                    style={{ fontFamily: "'Montserrat', sans-serif" }}
                  >
                    {slotFlash.type}! — ATTEMPT {slotFlash.attempts}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )
        })}
      </div>
      {timerOnBottom && timerRail}

      {/* Persistent Scoreboard Matrix Strip (hidden when Lower Third already occupies bottom band) */}
      {!hasLowerThird && category === 'boulder' && boulderLeaderboard.length > 0 && (
        <div className="bg-white/95 border-2 border-[#0A2472] rounded-xl px-4 py-2 flex items-center gap-4 overflow-hidden shadow-xl">
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="px-2.5 py-0.5 rounded bg-[#0A2472] text-white text-[10px] font-black italic uppercase tracking-wider">
              TOP LEADERS
            </span>
            <TripleSlashAccent color={COBALT} className="h-4" size="sm" />
          </div>
          <div className="grid grid-cols-5 items-center gap-3 flex-1 min-w-0">
            {boulderLeaderboard.slice(0, 5).map((c) => {
              const tops = (c.scores || []).filter((s) => s.isTop).length
              const zones = (c.scores || []).filter((s) => s.isZone).length
              return (
                <div key={c.id} className="flex min-w-0 items-center gap-2 text-sm text-[#0A2472]">
                  <span className="font-black italic tabular-nums" style={{ fontFamily: "'Chakra Petch', monospace" }}>
                    {c.rank}.
                  </span>
                  <span className="broadcast-name">
                    {c.name}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[#0A2472] text-white text-[11px] font-bold tabular-nums" style={{ fontFamily: "'Chakra Petch', monospace" }}>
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
      initial={{ y: 80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 80, opacity: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={`fixed broadcast-left broadcast-right z-20 mx-auto max-w-7xl ${hasTicker ? 'broadcast-stage-with-ticker' : 'broadcast-bottom'}`}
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

function AthleteIntroSpotlight({ data, branding }) {
  if (!data?.climber) return null
  const { climber, rank, totalTops, totalZones, totalAttempts, totalScore } = data
  return (
    <motion.div
      key={`intro-${climber.id}`}
      initial={{ x: -70, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -70, opacity: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="fixed broadcast-left bottom-[108px] z-20 w-[460px]"
    >
      <BroadcastPlate className="p-[5px]">
        <div className="bg-[#0A2472] px-4 py-2 flex items-center justify-between text-white">
          <span className="text-xs font-black italic uppercase tracking-wider">
            ATHLETE SPOTLIGHT • {branding?.eventSubtitle || 'SOLO RAYA 2026'}
          </span>
          <TripleSlashAccent color="#FFFFFF" className="h-4" size="sm" />
        </div>
        <div className="p-4 flex items-center gap-4">
          <div className="w-20 h-20 rounded-xl bg-[#F4F8FF] border-2 border-[#0A2472] overflow-hidden flex items-center justify-center flex-shrink-0">
            {climber.photo ? (
              <img src={climber.photo} alt={climber.name} className="w-full h-full object-cover" />
            ) : (
              <span className="text-2xl font-black text-[#0A2472]">#{climber.bib_number}</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-[#0A2472] text-white text-xs font-black">
                BIB {String(climber.bib_number || 0).padStart(2, '0')}
              </span>
              {rank && (
                <span className="px-2 py-0.5 rounded bg-amber-400 text-[#06184D] text-xs font-black">
                  RANK #{rank}
                </span>
              )}
            </div>
            <div
              className="broadcast-name text-xl text-[#0A2472] mt-1"
              style={{ fontFamily: "'Montserrat', sans-serif" }}
            >
              {climber.name}
            </div>
            <div className="broadcast-team">
              {climber.team || 'FPTI Karanganyar'}
            </div>
          </div>
        </div>
        <div className="px-4 pb-3 pt-2 border-t border-[#0A2472]/15 bg-[#F4F8FF] flex items-center justify-between text-xs font-black text-[#0A2472]">
          <span>{totalTops} TOP • {totalZones} ZONE • {totalAttempts} ATT</span>
          <span style={{ fontFamily: "'Chakra Petch', monospace" }} className="text-base">
            {Number(totalScore || 0).toFixed(1)} PTS
          </span>
        </div>
      </BroadcastPlate>
    </motion.div>
  )
}

function ReplayViewportFrame({ mode = 'replay', fullSafe = false }) {
  const isHighlight = mode === 'highlight'
  const cornerColor = isHighlight ? 'border-amber-400/90' : 'border-red-500/90'
  const glowColor = isHighlight ? 'bg-amber-400/70' : 'bg-red-500/75'
  const posClass = fullSafe ? 'fixed broadcast-safe' : 'absolute inset-3'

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
      {/* 4 subtle corner viewfinder brackets */}
      <span className={`absolute top-0 left-0 w-7 h-7 border-t-[3px] border-l-[3px] ${cornerColor} rounded-tl-sm`} />
      <span className={`absolute top-0 right-0 w-7 h-7 border-t-[3px] border-r-[3px] ${cornerColor} rounded-tr-sm`} />
      <span className={`absolute bottom-0 left-0 w-7 h-7 border-b-[3px] border-l-[3px] ${cornerColor} rounded-bl-sm`} />
      <span className={`absolute bottom-0 right-0 w-7 h-7 border-b-[3px] border-r-[3px] ${cornerColor} rounded-br-sm`} />

      {/* Center rim hairlines (unobtrusive broadcast framing) */}
      <span className={`absolute top-0 left-1/2 -translate-x-1/2 w-28 h-[2px] ${glowColor} rounded-full`} />
      <span className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-28 h-[2px] ${glowColor} rounded-full`} />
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

  const formattedTimecode = `${String(Math.floor(elapsedSec / 60)).padStart(2, '0')}:${(elapsedSec % 60)
    .toFixed(1)
    .padStart(4, '0')}`
  const titleText = isRecap
    ? `REKAP ${replay.recapCurrent}/${replay.recapTotal}`
    : replay?.label || (isHighlight ? 'HIGHLIGHT MOMENT' : 'INSTANT REPLAY')

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="inline-flex flex-col items-stretch">
        <div className="flex items-center gap-2">
          <BroadcastPlate
            as="div"
            tone="obsidian"
            wrapClassName="!w-auto"
            className={`relative overflow-hidden px-4 py-2 flex items-center gap-2.5 border-l-4 ${
              isHighlight ? 'border-l-amber-400' : 'border-l-red-500'
            }`}
          >
            {/* Subtle diagonal light sheen pass */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-transparent via-white/25 to-transparent replay-sheen-bar"
            />
            <span className="relative flex items-center justify-center w-6 h-6 rounded-full bg-white/10 flex-shrink-0">
              {isHighlight ? (
                <Star size={14} className="text-amber-300 fill-amber-300" />
              ) : (
                <RotateCcw size={14} className="text-red-400 replay-icon-spin" />
              )}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`size-2 rounded-full flex-shrink-0 animate-pulse ${
                  isHighlight ? 'bg-amber-400' : 'bg-red-500'
                }`}
              />
              <span
                className="text-sm font-black italic tracking-[0.12em] uppercase text-white"
                style={{ fontFamily: "'Montserrat', sans-serif" }}
              >
                {titleText}
              </span>
            </span>
            <TripleSlashAccent color={isHighlight ? '#FBBF24' : '#EF4444'} className="h-4 ml-0.5" size="sm" />
          </BroadcastPlate>

          {replay?.speedLabel && (
            <BroadcastPlate
              as="span"
              tone="cobalt"
              className="relative overflow-hidden broadcast-pill !px-3.5 !py-2"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-transparent via-sky-200/25 to-transparent replay-sheen-bar"
              />
              <span className="relative z-10 inline-flex items-center gap-1.5">
                <span>{replay.speedLabel}</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/15 text-sky-200">
                  0.5×
                </span>
              </span>
            </BroadcastPlate>
          )}

          <BroadcastPlate
            as="span"
            tone="paper"
            className="broadcast-pill !px-3 !py-2 !text-[#0A2472] tabular-nums"
          >
            <span className="text-[10px] font-black tracking-widest opacity-70">
              {isHighlight ? 'HLT' : 'RPL'}
            </span>
            <span style={{ fontFamily: "'Chakra Petch', monospace" }} className="font-bold">
              {formattedTimecode}
            </span>
          </BroadcastPlate>

          {replay?.metricLabel && (
            <BroadcastPlate as="span" tone="paper" className="broadcast-pill !py-2 !text-emerald-700">
              {replay.metricLabel}
            </BroadcastPlate>
          )}
        </div>

        {/* Sleek Replay Progress / Slow-Mo Scan Track */}
        <div className="mt-1 h-[3px] w-full rounded-full bg-[#040D29]/80 overflow-hidden border border-white/15">
          {durationSec > 0 ? (
            <motion.div
              key={`rpl-prog-${replay?.clipTimestamp || durationSec}`}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: durationSec, ease: 'linear' }}
              style={{ transformOrigin: 'left', willChange: 'transform' }}
              className={`h-full w-full ${
                isHighlight
                  ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-white'
                  : 'bg-gradient-to-r from-red-500 via-amber-400 to-white'
              }`}
            />
          ) : (
            <div
              className={`h-full w-1/3 rounded-full replay-scan-indicator ${
                isHighlight
                  ? 'bg-gradient-to-r from-transparent via-amber-400 to-transparent'
                  : 'bg-gradient-to-r from-transparent via-red-500 to-transparent'
              }`}
            />
          )}
        </div>
      </div>

      {replay?.sublabel && (
        <motion.div
          initial={{ x: -16, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ delay: 0.08, duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          <BroadcastPlate as="div" tone="obsidian" wrapClassName="!w-auto" className="px-4 py-1.5 flex items-center gap-2.5">
            <span className={`size-2 rounded-full flex-shrink-0 ${isHighlight ? 'bg-amber-400' : 'bg-red-500'}`} />
            <span className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider">
              {replay.sublabel}
            </span>
          </BroadcastPlate>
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

function SponsorCornerBug({ sponsors, config, hasReplayBadge, hasHeaderBar, isFrameMode, showsSplitHud, isObservationMode }) {
  const bugSponsors = useMemo(() => {
    return (sponsors || []).filter((s) => s.placement === 'bug' || s.placement === 'all')
  }, [sponsors])

  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (bugSponsors.length <= 1 || config?.pinnedSponsorId) return
    const sec = Math.max(5, parseInt(config?.rotationSeconds, 10) || 18)
    const timer = setInterval(() => setIndex((i) => (i + 1) % bugSponsors.length), sec * 1000)
    return () => clearInterval(timer)
  }, [bugSponsors.length, config?.rotationSeconds, config?.pinnedSponsorId])

  const activeSponsor = useMemo(() => {
    if (bugSponsors.length === 0) return null
    if (config?.pinnedSponsorId) {
      const pinned = bugSponsors.find((s) => Number(s.id) === Number(config.pinnedSponsorId))
      if (pinned) return pinned
    }
    return bugSponsors[index % bugSponsors.length]
  }, [bugSponsors, index, config?.pinnedSponsorId])

  if (!activeSponsor) return null

  const pos = config?.position || 'top-left'
  const topBase = showsSplitHud
    ? 'top-[128px]'
    : isObservationMode
    ? 'top-[128px]'
    : isFrameMode
    ? 'top-[230px]'
    : hasHeaderBar
    ? 'top-[128px]'
    : 'top-[78px]'
  const posClass =
    pos === 'top-right'
      ? `${topBase} broadcast-right`
      : pos === 'bottom-right'
      ? 'bottom-[174px] broadcast-right'
      : pos === 'bottom-left'
      ? 'bottom-[174px] broadcast-left'
      : hasReplayBadge
      ? 'top-[184px] broadcast-left'
      : `${topBase} broadcast-left`

  const tierLabel =
    activeSponsor.tier === 'title'
      ? 'TITLE SPONSOR'
      : activeSponsor.tier === 'official'
      ? 'OFFICIAL PARTNER'
      : 'SUPPORTED BY'

  return (
    <motion.div
      key="sponsor-bug-wrap"
      initial={{ opacity: 0, y: -14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -14 }}
      transition={{ duration: 0.35 }}
      className={`fixed ${posClass} z-20`}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={activeSponsor.id}
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.92 }}
          transition={{ duration: 0.3 }}
        >
          <BroadcastPlate
            tone="obsidian"
            wrapClassName="!w-auto"
            className="flex items-center gap-3 px-3.5 py-2"
          >
            <div className="w-9 h-9 rounded bg-white p-1 flex items-center justify-center overflow-hidden flex-shrink-0">
              <img src={activeSponsor.logo_url} alt={activeSponsor.name} className="w-full h-full object-contain" />
            </div>
            <div className="min-w-0">
              <div className="text-[9px] font-black tracking-[0.16em] text-sky-300 uppercase">{tierLabel}</div>
              <div
                className="text-xs font-extrabold text-white uppercase truncate max-w-[165px]"
                style={{ fontFamily: "'Montserrat', sans-serif" }}
              >
                {activeSponsor.name}
              </div>
            </div>
          </BroadcastPlate>
        </motion.div>
      </AnimatePresence>
    </motion.div>
  )
}

function BoulderTimerWidget({ timer, position, hasHeaderBar, hasTicker }) {
  // Top-right aligns flush with top-left ChampionshipCornerBug (same baseline 54px); only top-left offsets below it
  const offset = position === 'top-left' && hasHeaderBar
    ? 'top-[130px]'
    : position.startsWith('bottom') && hasTicker ? 'broadcast-stage-with-ticker' : ''

  return (
    <motion.div
      key="boulder-timer-widget"
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ duration: 0.35 }}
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
      <div className="flex items-center gap-4 px-5 py-2.5 rounded-xl bg-white border-2 border-[#0A2472] shadow-[0_12px_35px_rgba(10,36,114,0.45)]">
        <span
          className={`px-3.5 py-1 rounded-lg text-base font-black italic uppercase tracking-wider ${
            isTop
              ? 'bg-emerald-600 text-white'
              : isZone
              ? 'bg-amber-400 text-[#06184D]'
              : 'bg-[#0A2472] text-white'
          }`}
          style={{ fontFamily: "'Montserrat', sans-serif" }}
        >
          {event.type}!
        </span>
        <div>
          <div
            className="text-base font-black italic text-[#0A2472] uppercase leading-tight"
            style={{ fontFamily: "'Montserrat', sans-serif" }}
          >
            {extractCleanName(name)}
          </div>
          <div className="text-xs font-bold text-[#12369E]" style={{ fontFamily: "'Chakra Petch', monospace" }}>
            {event.discipline === 'speed'
              ? `LANE ${event.lane} • ${event.value}`
              : `BOULDER ${event.routeNumber} • ATTEMPT ${event.attempts}`}
          </div>
        </div>
        <TripleSlashAccent color={COBALT} className="h-6" size="sm" />
      </div>
    </motion.div>
  )
}

function BroadcastTickerBar({ ticker, sponsors }) {
  const tickerSponsors = (sponsors || []).filter((s) => s.placement === 'ticker' || s.placement === 'all')

  return (
    <motion.div
      key="broadcast-ticker"
      initial={{ y: 50, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 50, opacity: 0 }}
      transition={{ duration: 0.35 }}
      className="fixed broadcast-bottom broadcast-left broadcast-right h-11 z-30 bg-white border-t-2 border-[#0A2472] flex items-center overflow-hidden shadow-2xl"
    >
      <div
        className="h-full pl-4 pr-7 bg-[#0A2472] flex items-center gap-2 flex-shrink-0 z-10"
        style={{ clipPath: 'polygon(0 0, 100% 0, calc(100% - 14px) 100%, 0 100%)' }}
      >
        <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
        <span className="text-xs font-black italic tracking-widest text-white uppercase">INFO SIARAN</span>
      </div>

      <div className="flex-1 overflow-hidden px-4">
        <motion.div
          animate={{ x: ['0%', '-50%'] }}
          transition={{ duration: 30, ease: 'linear', repeat: Infinity }}
          className="w-max flex items-center gap-12 whitespace-nowrap text-sm font-black italic text-[#0A2472] tracking-wide uppercase"
          style={{ fontFamily: "'Montserrat', sans-serif" }}
        >
          {[0, 1, 2, 3].map((dup) => (
            <span key={dup} className="inline-flex items-center gap-12">
              <span>{ticker.text || 'SIRKUIT PANJAT TEBING SOLO RAYA 2026'}</span>
              <TripleSlashAccent color={COBALT} className="h-3.5" size="sm" />
            </span>
          ))}
        </motion.div>
      </div>

      {ticker.showSponsors && tickerSponsors.length > 0 && (
        <div className="h-full px-4 bg-[#F4F8FF] border-l-2 border-[#0A2472] flex items-center gap-3 flex-shrink-0 z-10">
          <span className="text-[10px] font-black italic text-[#0A2472] uppercase tracking-wider">SPONSORS</span>
          {tickerSponsors.slice(0, 5).map((sp) => (
            <div key={sp.id} className="h-7 px-2 rounded bg-white border border-[#0A2472]/25 flex items-center">
              <img src={sp.logo_url} alt={sp.name} className="h-5 w-auto object-contain" />
            </div>
          ))}
        </div>
      )}
    </motion.div>
  )
}

function BreakBumperOverlay({ bumper, sponsors, branding }) {
  const [secondsLeft, setSecondsLeft] = useState(0)

  useEffect(() => {
    const update = () => {
      if (!bumper?.countdownEndTime) {
        setSecondsLeft(0)
        return
      }
      setSecondsLeft(Math.max(0, Math.ceil((bumper.countdownEndTime - Date.now()) / 1000)))
    }
    update()
    const timer = setInterval(update, 1000)
    return () => clearInterval(timer)
  }, [bumper?.countdownEndTime])

  const bumperSponsors = (sponsors || []).filter((s) => s.placement === 'bumper' || s.placement === 'all')
  const logos = (branding?.headerLogos && branding.headerLogos.length > 0
    ? branding.headerLogos
    : ['/logo.jpeg']
  ).slice(0, 4)

  return (
    <motion.div
      key="break-bumper"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45 }}
      className="fixed inset-0 z-30 bg-[radial-gradient(circle_at_top,_#ffffff_0%,_#EBF2FF_55%,_#DCE7FF_100%)] flex flex-col items-center justify-center px-[96px] py-[54px] text-[#0A2472]"
    >
      {/* Decorative left wall & bottom mountain */}
      <div className="absolute left-0 bottom-0 pointer-events-none opacity-85">
        <ClimberWallSvg className="w-36 h-[440px]" />
      </div>
      <div className="absolute right-0 bottom-0 pointer-events-none opacity-90">
        <MountainPeaksSvg className="w-[460px] h-32" />
      </div>

      <div className="max-w-4xl w-full text-center space-y-6 relative z-10 bg-white/90 backdrop-blur-md rounded-3xl border-2 border-[#0A2472] p-10 shadow-[0_25px_70px_rgba(10,36,114,0.25)]">
        <div className="flex items-center justify-center gap-3">
          {logos.map((logo, idx) => (
            <div key={idx} className="w-12 h-12 rounded-xl bg-white border-2 border-[#0A2472]/25 p-1 flex items-center justify-center shadow-sm">
              <img src={logo} alt={`Logo ${idx + 1}`} className="w-full h-full object-contain" />
            </div>
          ))}
        </div>

        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#0A2472] text-white">
          <ClimbingHoldSvg className="w-4 h-4" />
          <span className="text-xs font-black italic tracking-widest uppercase">
            {branding?.kicker || 'Sirkuit'} {branding?.eventTitle || 'Panjat Tebing'} {branding?.eventSubtitle || 'Solo Raya 2026'}
          </span>
        </div>

        <h1
          className="text-5xl sm:text-6xl font-black italic uppercase tracking-tight text-[#0A2472]"
          style={{ fontFamily: "'Montserrat', sans-serif" }}
        >
          {bumper.title || 'SEGERA DIMULAI'}
        </h1>
        {bumper.subtitle && (
          <p className="text-xl text-[#12369E] font-bold">{bumper.subtitle}</p>
        )}

        {bumper.countdownEndTime && (
          <div className="pt-2">
            <div className="text-xs font-black italic tracking-widest uppercase text-[#12369E] mb-2">
              MULAI DALAM
            </div>
            <div
              className="inline-block px-10 py-4 rounded-2xl bg-[#0A2472] border-2 border-white text-7xl font-black tabular-nums text-white shadow-xl"
              style={{ fontFamily: "'Chakra Petch', monospace" }}
            >
              {formatClockTime(secondsLeft)}
            </div>
          </div>
        )}

        {bumper.showSponsors && bumperSponsors.length > 0 && (
          <div className="pt-6 border-t-2 border-[#0A2472]/15">
            <div className="text-xs font-black italic tracking-widest uppercase text-[#0A2472]/70 mb-4">
              OFFICIAL SPONSORS & PARTNERS
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4">
              {bumperSponsors.map((sp) => (
                <div
                  key={sp.id}
                  className="bg-white rounded-xl border border-[#0A2472]/30 px-5 py-2.5 flex items-center gap-3 shadow-md"
                >
                  <img src={sp.logo_url} alt={sp.name} className="h-9 w-auto object-contain" />
                  <span className="text-sm font-black italic text-[#0A2472]">{sp.name}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  )
}

function RoundPhasePill({ phase = 'climbing' }) {
  if (!phase || phase === 'climbing') return null
  const map = {
    observation: { label: 'ROUTE OBSERVATION', cls: 'bg-sky-500 text-white' },
    changeover: { label: 'PERGANTIAN ATLET • NEXT UP', cls: 'bg-amber-400 text-[#06184D]' },
    hold: { label: 'TECHNICAL HOLD • STAND BY', cls: 'bg-red-600 text-white' },
    official: { label: 'OFFICIAL VERIFIED RESULT', cls: 'bg-emerald-600 text-white' }
  }
  const cfg = map[phase]
  if (!cfg) return null
  return (
    <BroadcastPlate as="span" tone="cobalt" className={`broadcast-pill !px-3.5 !py-1 !text-xs ${cfg.cls}`}>
      {cfg.label}
    </BroadcastPlate>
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

function StingerTransition({ stinger, branding }) {
  const style = stinger.style || 'diagonal-wipe'
  const durationSec =
    style === 'replay-wipe'
      ? (stinger.speed === 'fast' ? 0.72 : stinger.speed === 'cinematic' ? 1.35 : 1.02)
      : (stinger.speed === 'fast' ? 0.55 : stinger.speed === 'cinematic' ? 1.25 : 0.85)

  const PALETTE = {
    cobalt: { bg: 'from-[#06184D] via-[#0A2472] to-[#12369E]', trim: 'border-white', badgeBg: 'bg-white text-[#0A2472]', blade: 'bg-sky-400', glow: 'text-sky-300' },
    crimson: { bg: 'from-[#1E0814] via-[#7F1D1D] to-[#06184D]', trim: 'border-amber-300', badgeBg: 'bg-amber-300 text-slate-950', blade: 'bg-red-600', glow: 'text-red-400' },
    gold: { bg: 'from-[#271804] via-amber-600 to-[#0A2472]', trim: 'border-amber-200', badgeBg: 'bg-[#0A2472] text-amber-300', blade: 'bg-amber-400', glow: 'text-amber-300' },
    emerald: { bg: 'from-emerald-700 via-emerald-500 to-[#0A2472]', trim: 'border-white', badgeBg: 'bg-white text-emerald-900', blade: 'bg-emerald-400', glow: 'text-emerald-300' }
  }
  const pal = PALETTE[stinger.accent] || PALETTE.cobalt

  if (style === 'replay-wipe') {
    const isLiveReturn = stinger.variant === 'live-return'
    const isHighlight = stinger.accent === 'gold'
    const EmblemIcon = isLiveReturn ? Radio : isHighlight ? Star : RotateCcw
    const kickerText = isLiveReturn
      ? 'LIVE CAMERA FEED'
      : isHighlight
      ? 'OFFICIAL HIGHLIGHT'
      : 'SLOW MOTION • 0.5×'

    return (
      <div
        key={`stinger-${stinger.ephemeralId || stinger.nonce || stinger.key}`}
        className="fixed inset-0 z-50 pointer-events-none overflow-hidden"
        aria-hidden="true"
      >
        {/* Layer 1: Lead Kinetic Color Blade */}
        <motion.div
          initial={{ x: '-125%' }}
          animate={{ x: ['-125%', '0%', '0%', '125%'] }}
          transition={{ duration: durationSec, times: [0, 0.28, 0.68, 0.96], ease: [0.76, 0, 0.24, 1] }}
          style={{ willChange: 'transform' }}
          className={`absolute -inset-y-8 -inset-x-24 -skew-x-12 ${pal.blade} shadow-[0_0_60px_rgba(0,0,0,0.65)]`}
        />

        {/* Layer 2: Optical Razor Sheen Sweep */}
        <motion.div
          initial={{ x: '-135%', opacity: 0.95 }}
          animate={{ x: ['-135%', '15%', '135%'], opacity: [0.95, 1, 0.7] }}
          transition={{ duration: durationSec * 0.88, ease: [0.65, 0, 0.35, 1] }}
          style={{ willChange: 'transform, opacity' }}
          className="absolute -inset-y-8 left-0 w-44 -skew-x-12 bg-gradient-to-r from-transparent via-white/90 to-transparent"
        />

        {/* Layer 3: Main Broadcast Curtain + Replay Sting Lockup */}
        <motion.div
          initial={{ x: '-118%' }}
          animate={{ x: ['-118%', '0%', '0%', '118%'] }}
          transition={{ duration: durationSec, times: [0, 0.32, 0.66, 1], ease: [0.76, 0, 0.24, 1] }}
          style={{ willChange: 'transform' }}
          className={`absolute inset-0 bg-gradient-to-br ${pal.bg} border-y-4 ${pal.trim} flex items-center justify-center overflow-hidden shadow-[0_0_95px_rgba(4,13,41,0.95)]`}
        >
          {/* Speed lines & architectural diagonal accent */}
          <div
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-24deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.22) 2px, transparent 2px, transparent 36px)'
            }}
          />
          <div className="pointer-events-none absolute -left-24 inset-y-0 w-64 -skew-x-12 bg-white/10" />
          <div className="pointer-events-none absolute -right-24 inset-y-0 w-80 -skew-x-12 bg-black/25" />
          <MountainPeaksSvg className="pointer-events-none absolute bottom-0 inset-x-0 w-full h-36 opacity-20" color="#FFFFFF" />

          {/* Centerpiece Broadcast Sting */}
          <motion.div
            initial={{ scale: 1.18, opacity: 0 }}
            animate={{ scale: [1.18, 1, 1, 0.94], opacity: [0, 1, 1, 0] }}
            transition={{ duration: durationSec, times: [0.14, 0.34, 0.66, 0.9], ease: [0.16, 1, 0.3, 1] }}
            style={{ willChange: 'transform, opacity' }}
            className="relative z-10 flex flex-col items-center gap-4 text-center px-10"
          >
            {/* Rotating Broadcast Reticle + Emblem */}
            <div className="relative flex items-center justify-center">
              <motion.div
                initial={{ rotate: 45, scale: 0.8 }}
                animate={{ rotate: -90, scale: 1 }}
                transition={{ duration: durationSec * 0.9, ease: [0.22, 1, 0.36, 1] }}
                style={{ willChange: 'transform' }}
                className="w-24 h-24 rounded-full border-2 border-dashed border-white/55 flex items-center justify-center"
              />
              <div className="absolute w-16 h-16 rounded-full bg-white text-[#0A2472] flex items-center justify-center shadow-2xl border-2 border-white/80">
                <EmblemIcon size={30} className={isHighlight ? 'text-amber-500 fill-amber-400' : isLiveReturn ? 'text-[#0A2472]' : 'text-red-600'} />
              </div>
              <div className="absolute -bottom-2 -right-3 w-10 h-10 rounded-xl bg-white border-2 border-[#0A2472] p-1 shadow-lg">
                <img
                  src={branding?.headerLogos?.[0] || '/logo.jpeg'}
                  alt="Event Logo"
                  className="w-full h-full object-contain"
                />
              </div>
            </div>

            {/* Flanking kinetic bars + Kicker */}
            <div className="flex items-center gap-4 w-full max-w-xl justify-center">
              <motion.span
                initial={{ scaleX: 0 }}
                animate={{ scaleX: [0, 1, 1, 0] }}
                transition={{ duration: durationSec, times: [0.15, 0.36, 0.66, 0.9] }}
                style={{ transformOrigin: 'right', willChange: 'transform' }}
                className="h-[3px] flex-1 bg-white/80 rounded-full"
              />
              <span className={`px-4 py-1 rounded-full text-xs font-black uppercase tracking-[0.26em] shadow ${pal.badgeBg}`}>
                {kickerText}
              </span>
              <motion.span
                initial={{ scaleX: 0 }}
                animate={{ scaleX: [0, 1, 1, 0] }}
                transition={{ duration: durationSec, times: [0.15, 0.36, 0.66, 0.9] }}
                style={{ transformOrigin: 'left', willChange: 'transform' }}
                className="h-[3px] flex-1 bg-white/80 rounded-full"
              />
            </div>

            {/* Main Wide Display Title */}
            <div className="flex items-center gap-4">
              <TripleSlashAccent color="#FFFFFF" className="h-11 hidden sm:inline-flex" size="md" />
              <div
                className="text-4xl sm:text-6xl font-black italic text-white uppercase tracking-[0.14em] drop-shadow-[0_6px_24px_rgba(0,0,0,0.6)]"
                style={{ fontFamily: "'Montserrat', sans-serif" }}
              >
                {stinger.label || 'INSTANT REPLAY'}
              </div>
              <TripleSlashAccent color="#FFFFFF" className="h-11 hidden sm:inline-flex" size="md" />
            </div>

            {stinger.sublabel && (
              <div
                className={`text-sm sm:text-base font-extrabold uppercase tracking-[0.22em] ${pal.glow}`}
                style={{ fontFamily: "'Chakra Petch', monospace" }}
              >
                {stinger.sublabel}
              </div>
            )}
          </motion.div>
        </motion.div>
      </div>
    )
  }

  const motionProps =
    style === 'shutter-split'
      ? {
          initial: { scaleY: 0, opacity: 0.9 },
          animate: { scaleY: [0, 1, 1, 0], opacity: [0.9, 1, 1, 0.9] },
          transition: { duration: durationSec, times: [0, 0.32, 0.68, 1], ease: [0.76, 0, 0.24, 1] }
        }
      : style === 'peak-reveal'
      ? {
          initial: { clipPath: 'polygon(50% 50%, 50% 50%, 50% 50%, 50% 50%)', opacity: 1 },
          animate: {
            clipPath: [
              'polygon(40% 50%, 50% 40%, 60% 50%, 50% 60%)',
              'polygon(-15% -15%, 115% -15%, 115% 115%, -15% 115%)',
              'polygon(-15% -15%, 115% -15%, 115% 115%, -15% 115%)',
              'polygon(48% 50%, 50% 48%, 52% 50%, 50% 52%)'
            ],
            opacity: [1, 1, 1, 0]
          },
          transition: { duration: durationSec, times: [0, 0.34, 0.66, 1], ease: [0.22, 1, 0.36, 1] }
        }
      : style === 'kinetic-slam'
      ? {
          initial: { scale: 1.35, opacity: 0 },
          animate: { scale: [1.35, 1, 1, 0.92], opacity: [0, 1, 1, 0] },
          transition: { duration: durationSec, times: [0, 0.28, 0.72, 1], ease: [0.22, 1, 0.36, 1] }
        }
      : {
          initial: { x: '-115%' },
          animate: { x: ['-115%', '0%', '0%', '115%'] },
          transition: { duration: durationSec, times: [0, 0.35, 0.65, 1], ease: [0.76, 0, 0.24, 1] }
        }

  return (
    <motion.div
      key={`stinger-${stinger.ephemeralId || stinger.nonce || stinger.key}`}
      {...motionProps}
      style={{ willChange: 'transform, opacity' }}
      className={`fixed inset-0 z-50 bg-gradient-to-br ${pal.bg} flex items-center justify-center shadow-[0_0_90px_rgba(10,36,114,0.9)] border-y-4 ${pal.trim} overflow-hidden`}
    >
      {/* Background Accent Stripes & Peaks */}
      <div className="pointer-events-none absolute -right-24 inset-y-0 w-72 -skew-x-12 bg-white/10" />
      <MountainPeaksSvg className="pointer-events-none absolute bottom-0 inset-x-0 w-full h-36 opacity-20" color="#FFFFFF" />

      <div className="relative z-10 flex flex-col items-center gap-4 text-center px-10">
        {stinger.sublabel && (
          <span className={`px-4 py-1 rounded-full text-xs font-black uppercase tracking-[0.25em] shadow ${pal.badgeBg}`}>
            {stinger.sublabel}
          </span>
        )}
        <div className="flex items-center gap-4">
          <div className="w-24 h-24 rounded-2xl bg-white border-2 border-[#0A2472] p-2 shadow-2xl">
            <img
              src={branding?.headerLogos?.[0] || '/logo.jpeg'}
              alt="Event Logo"
              className="w-full h-full object-contain"
            />
          </div>
          <TripleSlashAccent color="#FFFFFF" className="h-14" size="lg" />
        </div>
        <div
          className="text-4xl sm:text-5xl font-black italic text-white uppercase tracking-widest drop-shadow-lg"
          style={{ fontFamily: "'Montserrat', sans-serif" }}
        >
          {stinger.label || 'SIRKUIT PANJAT TEBING SOLO RAYA 2026'}
        </div>
      </div>
    </motion.div>
  )
}

export default MasterStageOverlay
