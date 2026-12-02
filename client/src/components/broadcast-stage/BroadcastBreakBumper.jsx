import { useLayoutEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import gsap from 'gsap'
import { DUR, EASE, GSAP_EASE } from '../../lib/broadcastMotion'
import { TripleSlashAccent } from './BroadcastSvgsAndChrome'
import { BroadcastSponsorGlass } from './BroadcastSponsorSuite'

const BUMPER_THEMES = {
  dark: { canvas: 'radial-gradient(ellipse at 72% 32%, #12369E, #061338 54%, #030A20)', text: '#F8FAFF', rule: '#93C5FD', accent: '#7DD3FC' },
  light: { canvas: 'radial-gradient(ellipse at 63% 30%, #FFFFFF, #ECF3FF 56%, #CFDDF5)', text: '#0A2472', rule: '#2555AB', accent: '#1D4ED8' }
}

function formatClock(seconds) {
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0')
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`
}

function CountdownRing({ endTime, accent }) {
  const stroke = useRef(null)
  const [seconds, setSeconds] = useState(() => Math.max(0, Math.ceil((endTime - Date.now()) / 1000)))

  useLayoutEffect(() => {
    const initialRemaining = Math.max(0, endTime - Date.now())
    let lastSecond = -1
    let frame
    const draw = () => {
      const remaining = Math.max(0, endTime - Date.now())
      const fraction = initialRemaining === 0 ? 0 : Math.min(1, remaining / initialRemaining)
      stroke.current.setAttribute('stroke-dashoffset', String(1 - fraction))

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
    <div data-countdown-beat className="relative mx-auto grid aspect-square w-[clamp(185px,27cqh,292px)] place-items-center">
      <svg aria-hidden="true" viewBox="0 0 160 160" className="absolute inset-0 h-full w-full" fill="none">
        <circle cx="80" cy="80" r="78" stroke="currentColor" opacity=".26" strokeWidth="1.5" strokeDasharray="1 4" />
        <circle cx="80" cy="80" r="69" stroke="currentColor" opacity=".18" strokeWidth="4.5" />
        <circle ref={stroke} cx="80" cy="80" r="69" pathLength="1" stroke={accent} strokeWidth="4.5"
          strokeDasharray="1 1" strokeDashoffset="1" strokeLinecap="round" transform="rotate(-90 80 80)" />
        <circle cx="80" cy="80" r="61" stroke="currentColor" opacity=".18" />
      </svg>
      <div className="relative text-center">
        <div className="text-sm font-black uppercase tracking-[0.16em]">MULAI DALAM</div>
        <div role="timer" className="bc-data mt-1 text-[clamp(36px,8cqh,82px)] font-black leading-none tabular-nums">{formatClock(seconds)}</div>
      </div>
    </div>
  )
}

function BumperArena({ theme }) {
  return (
    <div data-bumper-arena aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" style={{ background: theme.canvas }}>
      <div data-bumper-grid className="absolute -inset-[5%] opacity-[0.12]" style={{
        backgroundImage: `linear-gradient(${theme.rule} 1px, transparent 1px), linear-gradient(90deg, ${theme.rule} 1px, transparent 1px)`,
        backgroundSize: '84px 66px',
        maskImage: 'linear-gradient(145deg, transparent, black 66%)',
        willChange: 'transform'
      }} />
      <svg viewBox="0 0 960 540" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" fill="none" stroke={theme.rule}>
        <path data-bumper-vector pathLength="1" opacity=".26" strokeWidth="1.5"
          d="M0 483 135 387 216 423 332 340 433 417 517 364 591 423 729 265 851 412 912 376 960 395M650 355 705 346 729 265 759 377 785 333 851 412" />
        <path data-bumper-vector pathLength="1" opacity=".28" strokeWidth="1"
          d="M48 117h166l95-86m573 492H708l-25-27M123 211v-36m-18 18h36m699-21v-36m-18 18h36M30 71h900M30 474h900" />
      </svg>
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
        .fromTo(select('[data-bumper-arena]'), { opacity: 0 }, { opacity: 1, duration: 0.52 }, 0)
        .fromTo(select('[data-bumper-vector]'), { strokeDasharray: '1 1', strokeDashoffset: 1 }, {
          strokeDashoffset: 0, duration: 0.78, stagger: 0.1
        }, 0)
        .fromTo(select('[data-event-beat]'), { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: 0.31, stagger: 0.04 }, 0.18)
        .fromTo(select('[data-copy-beat]'), { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.06 }, 0.32)

      const countdown = select('[data-countdown-beat]')
      if (countdown.length) {
        timeline.fromTo(countdown, { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.45 }, 0.45)
      }
      const sponsorBeats = select('[data-sponsor-beat], [data-sponsor-bar]')
      if (sponsorBeats.length) {
        timeline.fromTo(sponsorBeats, { opacity: 0, y: 14 }, {
          opacity: 1, y: 0, duration: 0.38, stagger: { amount: 0.14 }
        }, 0.65)
      }
      gsap.to(select('[data-bumper-grid]'), { x: 30, y: 18, duration: 9, repeat: -1, yoyo: true, ease: 'sine.inOut' })
    }, root)
    return () => context.revert()
  }, [themeKey])

  return (
    <motion.div ref={root} exit={{ opacity: 0 }} transition={{ duration: DUR.plate, ease: EASE.out }}
      className="fixed inset-0 z-30 isolate overflow-hidden px-[96px] py-[54px]" style={{ color: theme.text }}>
      <BumperArena theme={theme} />
      <div className="relative z-10 mx-auto flex h-full max-w-[1460px] flex-col justify-center gap-5 text-center">
        <header className="flex flex-wrap items-center justify-center gap-3">
          {logos.map((logo, index) => (
            <span data-event-beat key={`${logo}-${index}`} className="h-12 w-12 shrink-0 rounded-lg border border-[#0A2472]/15 bg-white p-1.5 shadow-lg">
              <img src={logo} alt={`Logo acara ${index + 1}`} className="h-full w-full object-contain" />
            </span>
          ))}
          <span data-event-beat className="inline-flex items-center gap-3 rounded-full bg-[#0A2472] px-4 py-2 text-sm font-black uppercase tracking-[0.13em] text-white">
            <TripleSlashAccent color="#7DD3FC" className="h-4 shrink-0" size="sm" />
            {branding?.kicker || 'Sirkuit'} {branding?.eventTitle || 'Panjat Tebing'} {branding?.eventSubtitle || 'Solo Raya 2026'}
          </span>
        </header>
        <div className="py-2">
          <h1 data-copy-beat className="bc-display break-words text-[clamp(36px,5.4cqw,104px)] font-black italic uppercase leading-[0.98] tracking-[-0.04em]">
            {bumper?.title || 'SEGERA DIMULAI'}
          </h1>
          {bumper?.subtitle && <p data-copy-beat className="mt-2 text-[clamp(16px,1.65cqw,30px)] font-bold">{bumper.subtitle}</p>}
        </div>
        {hasCountdown && <CountdownRing endTime={endTime} accent={theme.accent} />}
        {active.length > 0 && <div data-sponsor-bar className="pt-2"><BroadcastSponsorGlass sponsors={active} /></div>}
      </div>
    </motion.div>
  )
}

export default BroadcastBreakBumper
