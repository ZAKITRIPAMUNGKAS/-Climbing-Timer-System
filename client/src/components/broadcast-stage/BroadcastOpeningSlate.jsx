import { useLayoutEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import gsap from 'gsap'
import { MapPin, Sparkles } from 'lucide-react'
import { DUR, EASE, GSAP_EASE } from '../../lib/broadcastMotion'
import { TripleSlashAccent } from './BroadcastSvgsAndChrome'
import { BroadcastSponsorGlass } from './BroadcastSponsorSuite'

const THEMES = {
  'cobalt-rush': { flare: '#1945AF', base: '#040D29', edge: '#081E58', accent: '#7DD3FC', text: '#FFF', rule: '#9EC8FF', sheen: '#E0F2FE' },
  'championship-gold': { flare: '#62421B', base: '#120E15', edge: '#27180A', accent: '#F5C542', text: '#FFF7DF', rule: '#F6CA72', sheen: '#FFF3B8' },
  'midnight-neon': { flare: '#104A57', base: '#06091B', edge: '#0B182E', accent: '#67E8F9', text: '#F0FDFF', rule: '#77DDE9', sheen: '#CFFAFE' },
  'clean-studio': { flare: '#FFFFFF', base: '#DCE8FB', edge: '#EDF4FF', accent: '#0A2472', text: '#061338', rule: '#2353A5', sheen: '#2B68ED' }
}

function ElevationGrid({ theme }) {
  return (
    <div aria-hidden="true" data-arena className="pointer-events-none absolute inset-0"
      style={{ background: `radial-gradient(ellipse at 67% 44%, ${theme.flare}, ${theme.edge} 49%, ${theme.base} 100%)` }}>
      <div className="absolute inset-0 opacity-[0.12]" style={{
        backgroundImage: `linear-gradient(${theme.rule} 1px, transparent 1px), linear-gradient(90deg, ${theme.rule} 1px, transparent 1px)`,
        backgroundSize: '88px 68px',
        maskImage: 'linear-gradient(125deg, transparent, black 52%)'
      }} />
      <svg viewBox="0 0 960 540" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" fill="none" stroke={theme.rule}>
        <g opacity=".17" strokeWidth="1">
          <path d="M16 93h928M16 449h928M160 40v460M800 40v460M16 278h928" strokeDasharray="4 8" />
          <path d="M28 80v26m-13-13h26M932 436v26m-13-13h26M904 115l-166 242H582m134 84 154-222h62" />
        </g>
        <g opacity=".32" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
          <path data-elevation-path pathLength="1" d="M37 444 184 380 284 407 398 352 478 391 591 296 652 326 772 208 876 352 931 326 960 363 M652 326 722 320 772 208 792 303 821 280 876 352" />
          <path data-elevation-path pathLength="1" d="M814 118c13-15 41-19 63-9 15 7 24 21 20 34-3 11-18 9-31 18-12 8-18 20-35 16-20-5-25-21-24-35 0-9 2-17 7-24Zm22 7c10-8 28-8 39-3m-41 40c10 2 18-8 27-13m-10-16a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z" />
        </g>
      </svg>
      <div data-ambient-sheen className="absolute inset-y-0 left-0 w-full opacity-10" style={{
        background: `linear-gradient(108deg, transparent 45%, ${theme.sheen} 51%, transparent 56%)`,
        transform: 'translateX(-100%)',
        willChange: 'transform'
      }} />
    </div>
  )
}

export function BroadcastOpeningSlate({ intro, branding, sponsors = [] }) {
  const root = useRef(null)
  const themeKey = intro?.theme || 'cobalt-rush'
  const theme = THEMES[themeKey] || THEMES['cobalt-rush']
  const active = intro?.showSponsors === false ? [] : (sponsors || []).filter((sponsor) => sponsor.is_active)
  const logos = intro?.showLogos === false ? [] : (branding?.headerLogos?.length ? branding.headerLogos : ['/logo.jpeg']).slice(0, 4)
  const headline = intro?.headline || 'SOLO RAYA 2026'

  useLayoutEffect(() => {
    const context = gsap.context(() => {
      const select = gsap.utils.selector(root)
      const timeline = gsap.timeline({ defaults: { ease: GSAP_EASE.out } })
        .fromTo(select('[data-arena]'), { opacity: 0 }, { opacity: 1, duration: 0.55 }, 0)
        .fromTo(select('[data-elevation-path]'), { strokeDasharray: '1 1', strokeDashoffset: 1 }, {
          strokeDashoffset: 0, stagger: 0.09, duration: 0.66, ease: GSAP_EASE.data
        }, 0.1)
        .fromTo(select('[data-header-beat]'), { opacity: 0, x: -18 }, {
          opacity: 1, x: 0, stagger: 0.04, duration: 0.32
        }, 0.2)
        .fromTo(select('[data-kicker]'), { clipPath: 'inset(100% 0 0 0)', y: 15, opacity: 0 }, {
          clipPath: 'inset(0% 0 0 0)', y: 0, opacity: 1, duration: 0.35
        }, 0.32)
        .fromTo(select('[data-nameplate]'), { opacity: 0, y: 30, scale: 0.97 }, {
          opacity: 1, y: 0, scale: 1, duration: 0.52
        }, 0.44)
        .fromTo(select('[data-title-sweep]'), { xPercent: -105 }, { xPercent: 105, duration: 0.62, ease: GSAP_EASE.data }, 0.44)
        .fromTo(select('[data-detail-beat]'), { opacity: 0, y: 16 }, {
          opacity: 1, y: 0, stagger: 0.05, duration: 0.36
        }, 0.62)
      const sponsorBeats = select('[data-sponsor-beat], [data-sponsor-bar]')
      if (sponsorBeats.length) {
        timeline.fromTo(sponsorBeats, { opacity: 0, y: 14 }, {
          opacity: 1, y: 0, stagger: { amount: 0.1 }, duration: 0.35
        }, 0.85)
      }
      gsap.fromTo(select('[data-ambient-sheen]'), { xPercent: -100 }, {
        xPercent: 100, duration: 1.3, delay: 1.3, repeat: -1, repeatDelay: 4.5, ease: 'none'
      })
    }, root)
    return () => context.revert()
  }, [themeKey])

  return (
    <motion.div ref={root} exit={{ opacity: 0 }} transition={{ duration: DUR.plate, ease: EASE.out }}
      className="fixed inset-0 z-30 isolate overflow-hidden" style={{ color: theme.text }}>
      <ElevationGrid theme={theme} />
      <div className="broadcast-safe absolute z-10 grid grid-rows-[auto_minmax(0,1fr)_auto] gap-6">
        <header className="flex items-center justify-between gap-5 border-b pb-4" style={{ borderColor: `${theme.rule}57` }}>
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            {logos.map((logo, index) => (
              <span data-header-beat key={`${logo}-${index}`} className="h-14 w-14 shrink-0 rounded-lg border border-[#0A2472]/15 bg-white p-1.5 shadow-lg">
                <img src={logo} alt={`Logo acara ${index + 1}`} className="h-full w-full object-contain" />
              </span>
            ))}
          </div>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-4">
            {intro?.dateLabel && <span data-header-beat className="bc-data text-sm font-bold uppercase tracking-wider">{intro.dateLabel}</span>}
            <span data-header-beat className="inline-flex items-center gap-2 rounded-full bg-[#BE123C] px-4 py-2 text-sm font-black tracking-[0.16em] text-white">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-white" aria-hidden="true" />LIVE STREAMING
            </span>
            <span data-header-beat><TripleSlashAccent color={theme.accent} className="h-7" /></span>
          </div>
        </header>

        <div className="flex min-h-0 flex-col items-start justify-center gap-5">
          <p data-kicker className="text-base font-black uppercase tracking-[0.26em]" style={{ color: theme.accent }}>{intro?.eyebrow || 'SIRKUIT PANJAT TEBING'}</p>
          <div data-nameplate className="relative inline-block max-w-full overflow-hidden border-y py-3 pr-8" style={{ borderColor: `${theme.rule}57` }}>
            <h1 className="bc-display break-words text-[clamp(42px,7.2cqw,138px)] font-black italic uppercase leading-[0.97] tracking-[-0.055em]">{headline}</h1>
            <div data-title-sweep aria-hidden="true" className="pointer-events-none absolute inset-0" style={{
              background: `linear-gradient(108deg, transparent 41%, ${theme.sheen}75 49%, transparent 57%)`,
              willChange: 'transform'
            }} />
          </div>
          <p data-detail-beat className="text-[clamp(16px,2cqw,38px)] font-bold uppercase tracking-wide">{intro?.subheadline || 'GRAND FINAL — BOULDER & SPEED CHAMPIONSHIP'}</p>
          {(intro?.venue || intro?.ctaBadge) && (
            <div className="flex flex-wrap items-center gap-3">
              {intro.venue && <span data-detail-beat className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold" style={{ borderColor: `${theme.rule}70` }}><MapPin size={17} aria-hidden="true" />{intro.venue}</span>}
              {intro.ctaBadge && <span data-detail-beat className="inline-flex items-center gap-2 rounded-full bg-[#0A2472] px-4 py-2 text-sm font-black uppercase tracking-wide text-white"><Sparkles size={17} aria-hidden="true" />{intro.ctaBadge}</span>}
            </div>
          )}
        </div>

        {active.length > 0 && <div data-sponsor-bar><BroadcastSponsorGlass sponsors={active} /></div>}
      </div>
    </motion.div>
  )
}

export default BroadcastOpeningSlate
