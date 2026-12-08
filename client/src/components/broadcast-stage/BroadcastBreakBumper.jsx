import { useLayoutEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import gsap from 'gsap'
import { DUR, EASE, GSAP_EASE } from '../../lib/broadcastMotion'
import { BroadcastSponsorGlass } from './BroadcastSponsorSuite'

const BUMPER_THEMES = {
  dark: {
    surface: '#08173B',
    panel: '#090D16',
    ink: '#FFFFFF',
    muted: '#94A3B8',
    accent: '#DC1C2E',
    paper: '#F4F5F7',
    rule: 'rgba(255, 255, 255, 0.16)'
  },
  light: {
    surface: '#F2F4F7',
    panel: '#FFFFFF',
    ink: '#08173B',
    muted: '#475569',
    accent: '#DC1C2E',
    paper: '#08173B',
    rule: 'rgba(8, 23, 59, 0.16)'
  }
}

function formatClock(seconds) {
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0')
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`
}

function CountdownBlock({ endTime, theme }) {
  const barRef = useRef(null)
  const [seconds, setSeconds] = useState(() => Math.max(0, Math.ceil((endTime - Date.now()) / 1000)))

  useLayoutEffect(() => {
    const initialRemaining = Math.max(0, endTime - Date.now())
    let lastSecond = -1
    let frame
    const draw = () => {
      const remaining = Math.max(0, endTime - Date.now())
      const fraction = initialRemaining === 0 ? 0 : Math.min(1, remaining / initialRemaining)
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${fraction})`
      }

      const nextSecond = Math.ceil(remaining / 1000)
      if (nextSecond !== lastSecond) {
        lastSecond = nextSecond
        setSeconds(nextSecond)
      }
      if (remaining > 0) frame = requestAnimationFrame(draw)
    }

    draw()
    return () => cancelAnimationFrame(frame)
  }, [endTime])

  return (
    <div
      data-countdown-beat
      className="inline-flex flex-col min-w-[320px] border"
      style={{ backgroundColor: theme.panel, borderColor: theme.rule }}
    >
      <div className="flex items-center justify-between gap-6 px-6 py-4">
        <div className="flex flex-col items-start">
          <span className="bc-data text-[11px] font-bold uppercase tracking-[0.22em]" style={{ color: theme.accent }}>
            STANDBY COUNTDOWN
          </span>
          <span className="bc-data text-sm font-bold uppercase tracking-[0.16em] mt-1" style={{ color: theme.muted }}>
            MULAI DALAM
          </span>
        </div>
        <div
          role="timer"
          className="bc-data text-[64px] font-bold leading-none tabular-nums"
          style={{ color: theme.ink }}
        >
          {formatClock(seconds)}
        </div>
      </div>
      <div className="h-1.5 w-full overflow-hidden" style={{ backgroundColor: theme.rule }}>
        <div
          ref={barRef}
          className="h-full w-full origin-left"
          style={{ backgroundColor: theme.accent, transform: 'scaleX(1)' }}
        />
      </div>
    </div>
  )
}

export function BroadcastBreakBumper({ bumper, sponsors = [], branding }) {
  const root = useRef(null)
  const themeKey = bumper?.theme === 'dark' ? 'dark' : 'light'
  const theme = BUMPER_THEMES[themeKey]
  const endTime = Number(bumper?.countdownEndTime)
  const hasCountdown = Number.isFinite(endTime) && endTime > 0
  const active = bumper?.showSponsors
    ? (sponsors || []).filter((sponsor) => sponsor.is_active !== false && (sponsor.placement === 'bumper' || sponsor.placement === 'all'))
    : []
  const logos = (branding?.headerLogos?.length ? branding.headerLogos : ['/logo.jpeg']).slice(0, 4)

  useLayoutEffect(() => {
    const context = gsap.context(() => {
      const select = gsap.utils.selector(root)
      const timeline = gsap.timeline({ defaults: { ease: GSAP_EASE.out } })
        .fromTo(select('[data-bumper-blade]'), { xPercent: 18, opacity: 0 }, { xPercent: 0, opacity: 1, duration: 0.48, stagger: 0.06 }, 0)
        .fromTo(select('[data-event-beat]'), { opacity: 0, y: -12 }, { opacity: 1, y: 0, duration: 0.3, stagger: 0.04 }, 0.12)
        .fromTo(select('[data-title-line]'), { yPercent: 110 }, { yPercent: 0, duration: 0.54 }, 0.2)
        .fromTo(select('[data-copy-beat]'), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.38, stagger: 0.06 }, 0.3)

      const countdown = select('[data-countdown-beat]')
      if (countdown.length) {
        timeline.fromTo(countdown, { clipPath: 'inset(0 100% 0 0)', opacity: 0.6 }, { clipPath: 'inset(0 0% 0 0)', opacity: 1, duration: 0.42 }, 0.38)
      }
      const sponsorBeats = select('[data-sponsor-beat], [data-sponsor-bar]')
      if (sponsorBeats.length) {
        timeline.fromTo(sponsorBeats, { opacity: 0, y: 12 }, {
          opacity: 1, y: 0, duration: 0.34, stagger: { amount: 0.12 }
        }, 0.5)
      }
    }, root)
    return () => context.revert()
  }, [themeKey])

  return (
    <motion.div
      ref={root}
      exit={{ opacity: 0 }}
      transition={{ duration: DUR.plate, ease: EASE.out }}
      className="fixed inset-0 z-30 isolate overflow-hidden px-[96px] py-[64px] flex flex-col justify-between"
      style={{ backgroundColor: theme.surface, color: theme.ink }}
    >
      {/* Architectural right-edge diagonal blade accent */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-y-0 right-0 w-[16%] overflow-hidden">
        <div
          data-bumper-blade
          className="absolute inset-0"
          style={{ backgroundColor: theme.accent, clipPath: 'polygon(64% 0, 100% 0, 100% 100%, 34% 100%)' }}
        />
        <div
          data-bumper-blade
          className="absolute inset-0"
          style={{ backgroundColor: theme.paper, clipPath: 'polygon(72% 0, 100% 0, 100% 100%, 42% 100%)' }}
        />
        <div
          data-bumper-blade
          className="absolute inset-0"
          style={{ backgroundColor: '#090D16', clipPath: 'polygon(76% 0, 100% 0, 100% 100%, 46% 100%)' }}
        />
      </div>

      {/* Header row */}
      <header className="relative z-10 flex flex-wrap items-center gap-4 max-w-[82%]">
        <div className="flex items-center gap-2">
          {logos.map((logo, index) => (
            <span
              data-event-beat
              key={`${logo}-${index}`}
              className="size-12 shrink-0 bg-white p-1.5 border border-black/10 flex items-center justify-center"
            >
              <img src={logo} alt={`Logo acara ${index + 1}`} className="h-full w-full object-contain" />
            </span>
          ))}
        </div>
        <div data-event-beat className="h-8 w-px" style={{ backgroundColor: theme.rule }} aria-hidden="true" />
        <div data-event-beat className="flex items-center gap-2.5 bc-data text-xs font-bold uppercase tracking-[0.2em]">
          <span className="size-2 bg-[#DC1C2E]" aria-hidden="true" />
          <span>
            {branding?.kicker || 'SIRKUIT'} · {branding?.eventTitle || 'PANJAT TEBING'} · {branding?.eventSubtitle || 'SOLO RAYA 2026'}
          </span>
        </div>
      </header>

      {/* Main focal block */}
      <div className="relative z-10 max-w-[78%] space-y-6 my-auto">
        <div className="space-y-3">
          <div className="overflow-hidden">
            <h1
              data-title-line
              className="bc-display break-words text-[clamp(44px,5.2cqw,96px)] font-black italic uppercase leading-[0.94] tracking-[-0.04em]"
            >
              {bumper?.title || 'SEGERA DIMULAI'}
            </h1>
          </div>
          <div className="h-1 w-20 bg-[#DC1C2E]" aria-hidden="true" />
          {bumper?.subtitle && (
            <p data-copy-beat className="bc-data text-[clamp(16px,1.4cqw,24px)] font-bold uppercase tracking-[0.14em]" style={{ color: theme.muted }}>
              {bumper.subtitle}
            </p>
          )}
        </div>

        {hasCountdown && <CountdownBlock endTime={endTime} theme={theme} />}
      </div>

      {/* Bottom partner strip */}
      <div className="relative z-10 max-w-[82%]">
        {active.length > 0 ? (
          <div data-sponsor-bar>
            <BroadcastSponsorGlass sponsors={active} dark={themeKey === 'dark'} />
          </div>
        ) : (
          <div className="border-t pt-3 bc-data text-xs font-semibold uppercase tracking-[0.2em]" style={{ borderColor: theme.rule, color: theme.muted }}>
            {branding?.channelName || 'FPTI KARANGANYAR · OFFICIAL BROADCAST'}
          </div>
        )}
      </div>
    </motion.div>
  )
}

export default BroadcastBreakBumper
