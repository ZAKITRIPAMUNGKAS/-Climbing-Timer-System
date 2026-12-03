import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { Radio, RotateCcw, Star } from 'lucide-react'
import { resolveStingerTiming } from '../../lib/broadcastMotion'
import { TripleSlashAccent } from './BroadcastSvgsAndChrome'

const PALETTES = {
  cobalt: { blade: '#142b65', light: '#72d8ff', edge: '#228cb5', ink: '#060e25' },
  crimson: { blade: '#422236', light: '#ff899c', edge: '#ae2541', ink: '#140d1c' },
  gold: { blade: '#4a3721', light: '#ffdd89', edge: '#ab7825', ink: '#15121a' },
  emerald: { blade: '#174644', light: '#64e8bb', edge: '#20896e', ink: '#061c21' }
}

const BLADE_TRAVEL = {
  'diagonal-wipe': { enter: { xPercent: -115, skewX: -16 }, exit: { xPercent: 115, skewX: -16 }, rest: { xPercent: 0, skewX: -16 } },
  'replay-wipe': { enter: { xPercent: 115, skewX: 12 }, exit: { xPercent: -115, skewX: 12 }, rest: { xPercent: 0, skewX: 12 } },
  'kinetic-slam': { enter: { yPercent: -115, scale: 1.08 }, exit: { yPercent: 115, scale: 1.08 }, rest: { yPercent: 0, scale: 1 } },
  'peak-reveal': { enter: { scale: 0 }, exit: { scale: 0 }, rest: { scale: 1 }, ease: 'expo.out' },
  fade: { enter: { opacity: 0 }, exit: { opacity: 0 }, rest: { opacity: 1 } }
}

// The two halves overlap slightly when parked to cover subpixel seams on scaled canvases.
const SHUTTER_MASKS = {
  vertical: ['inset(0 0 49.8% 0)', 'inset(49.8% 0 0 0)'],
  horizontal: ['inset(0 49.8% 0 0)', 'inset(0 0 0 49.8%)']
}
const PEAK_MASK = 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)'

function animateBlade(timeline, blade, travel, { cover, reveal, total }, isAccent) {
  const start = isAccent ? 0 : cover * 0.11
  const leave = isAccent ? reveal + (total - reveal) * 0.09 : reveal
  gsap.set(blade, { ...travel.enter, force3D: true })
  timeline.to(blade, {
    ...travel.rest, duration: cover - start, ease: travel.ease || 'power3.inOut'
  }, start).to(blade, {
    ...travel.exit, duration: total - leave, ease: 'expo.inOut'
  }, leave)
}

function StingerBlade({ palette, accent = false, clipPath, geometry }) {
  const isPeak = geometry === 'peak'
  const isSlam = geometry === 'slam'
  const inset = clipPath || geometry === 'fade' ? 'inset-0' : isPeak ? '-inset-[55%]' : '-inset-x-[12%] -inset-y-[5%]'

  return (
    <div data-stinger-blade data-accent={accent ? '' : undefined}
      className={`absolute ${inset} overflow-hidden will-change-transform`}
      style={{ clipPath: clipPath || (isPeak ? PEAK_MASK : undefined) }}>
      <div className="absolute inset-0" style={{
        background: accent
          ? `linear-gradient(148deg, ${palette.ink}, ${palette.edge} 58%, ${palette.edge})`
          : `radial-gradient(ellipse at 50% 45%, ${palette.blade}, ${palette.ink} 80%)`
      }} />
      {!accent && (
        <div className="absolute inset-0" style={{
          background: `repeating-linear-gradient(${isSlam ? 105 : 148}deg, transparent 0 59px, #d3e9ff19 60px, transparent 61px 120px)`
        }} />
      )}
    </div>
  )
}

function EmblemLockup({ stinger, branding, palette, replay }) {
  const live = stinger.variant === 'live-return'
  const highlight = stinger.accent === 'gold' || stinger.variant === 'highlight'
  const ReplayIcon = live ? Radio : highlight ? Star : RotateCcw
  const headline = stinger.label || (replay
    ? live ? 'BACK TO LIVE' : highlight ? 'OFFICIAL HIGHLIGHT' : 'INSTANT REPLAY'
    : 'SIRKUIT PANJAT TEBING SOLO RAYA 2026')
  const sublabel = stinger.sublabel || (replay && (live ? 'LIVE CAMERA FEED' : highlight ? 'OFFICIAL HIGHLIGHT' : 'SLOW MOTION · 0.5×'))
  const logo = branding?.headerLogos?.[0] || '/logo.jpeg'

  return (
    <div className="broadcast-safe absolute flex items-center justify-center text-center text-white">
      <div data-lockup className="relative isolate flex max-w-[1260px] flex-col items-center gap-5 will-change-transform">
        <svg viewBox="0 0 650 380" className="absolute left-1/2 top-1/2 -z-10 w-[650px] -translate-x-1/2 -translate-y-1/2"
          fill="none" stroke={palette.light} aria-hidden="true">
          <path d="M325 16 625 112v119L325 365 25 231V112Z" opacity=".2" />
          <path d="M325 35 602 125v90L325 345 48 215v-90Z" opacity=".14" />
          <path d="M16 277 188 169l55 37L325 91l111 130 44-34 153 90M204 267l121-151 94 114" opacity=".28" strokeWidth="2" />
          <path d="M274 33 325 16l51 17M274 342l51 23 51-23M6 150v62m638-62v62" opacity=".58" strokeWidth="3" />
        </svg>
        <div data-emblem-beat className="flex items-center justify-center gap-5">
          {replay ? (
            <div className="relative grid h-28 w-28 place-items-center">
              <svg data-reticle viewBox="0 0 112 112" className="absolute inset-0 h-full w-full">
                <circle cx="56" cy="56" r="48" fill="none" stroke={palette.light} strokeWidth="2" strokeDasharray="3 7" />
                <path d="M56 2v16m0 76v16M2 56h16m76 0h16" fill="none" stroke="white" strokeWidth="3" />
              </svg>
              <span className="grid h-[68px] w-[68px] place-items-center rounded-full bg-white shadow-xl" style={{ color: palette.ink }}>
                <ReplayIcon size={32} />
              </span>
              <span className="absolute -bottom-1 -right-2 h-10 w-10 rounded-lg bg-white p-1">
                <img src={logo} alt="" className="h-full w-full object-contain" />
              </span>
            </div>
          ) : (
            <span className="h-24 w-24 rounded-xl border border-white bg-white p-2 shadow-2xl">
              <img src={logo} alt="" className="h-full w-full object-contain" />
            </span>
          )}
          <TripleSlashAccent color={palette.light} className="h-12" size="lg" />
        </div>
        <div data-emblem-beat className="bc-display text-balance break-words text-[clamp(36px,4.3vw,84px)] font-black italic uppercase leading-[0.98] tracking-tight drop-shadow-lg">
          {headline}
        </div>
        {(sublabel || replay) && (
          <div data-emblem-beat className="flex flex-wrap items-center justify-center gap-3">
            {replay && <span className="rounded-full bg-[#E11D2E] px-4 py-1.5 text-sm font-black uppercase tracking-widest">{live ? 'LIVE' : 'REPLAY'}</span>}
            {sublabel && <span className="rounded-full border px-4 py-1.5 text-sm font-black uppercase tracking-[0.18em]" style={{ borderColor: palette.edge, color: palette.light }}>{sublabel}</span>}
          </div>
        )}
      </div>
    </div>
  )
}

export function BroadcastStingerOverlay({ stinger, branding }) {
  const root = useRef(null)
  const style = stinger?.style || 'diagonal-wipe'
  const speed = stinger?.speed
  const stingerKey = stinger?.key ?? stinger?.ephemeralId ?? stinger?.nonce
  const liveStinger = Boolean(stinger)
  const palette = PALETTES[stinger?.accent] || PALETTES.cobalt
  const replay = style === 'replay-wipe'
  const axis = style === 'center-split' ? 'horizontal'
    : style === 'vertical-shutter' || style === 'shutter-split' ? 'vertical' : null
  const isSlam = style === 'kinetic-slam'
  const geometry = style === 'peak-reveal' ? 'peak' : isSlam ? 'slam' : style === 'fade' ? 'fade' : 'wipe'

  useLayoutEffect(() => {
    if (!liveStinger) return

    const ctx = gsap.context(() => {
      const { coverMs, cutMs, revealMs, totalMs } = resolveStingerTiming(style, speed)
      const cover = coverMs / 1000
      const cut = cutMs / 1000
      const reveal = revealMs / 1000
      const total = totalMs / 1000
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const select = gsap.utils.selector(root)
      const lockup = select('[data-lockup]')
      const beats = select('[data-emblem-beat]')
      const timeline = gsap.timeline()
        .addLabel('cover', cover)
        .addLabel('cut', cut)
        .addLabel('reveal', reveal)
        .addLabel('end', total)

      const timing = { cover, reveal, total }
      if (reducedMotion) {
        gsap.set(select('[data-stinger-blade]'), { visibility: 'hidden' })
        gsap.set(select('[data-stinger-dissolve]'), { visibility: 'visible' })
        animateBlade(timeline, select('[data-stinger-dissolve]'), BLADE_TRAVEL.fade, timing, false)
      } else {
        gsap.set(select('[data-stinger-dissolve]'), { visibility: 'hidden' })
        select('[data-stinger-blade]').forEach((blade, index) => {
          const accent = blade.hasAttribute('data-accent')
          if (axis) {
            const property = axis === 'vertical' ? 'yPercent' : 'xPercent'
            const offset = index % 2 === 0 ? -56 : 56
            animateBlade(timeline, blade, { enter: { [property]: offset }, exit: { [property]: offset }, rest: { [property]: 0 } }, timing, accent)
          } else {
            animateBlade(timeline, blade, BLADE_TRAVEL[style] || BLADE_TRAVEL['diagonal-wipe'], timing, accent)
          }
        })
      }

      const lockupStart = cover * 0.55
      const lockupRelease = Math.min(reveal, cut + 0.18)
      const lockupExit = (total - reveal) * 0.64
      timeline.fromTo(lockup, { opacity: 0, scale: reducedMotion ? 1 : isSlam ? 1.09 : 0.95 }, {
        opacity: 1, scale: 1, force3D: true, ease: 'expo.out', duration: cut - lockupStart
      }, lockupStart).to(lockup, {
        opacity: 0, scale: reducedMotion ? 1 : 1.04, ease: 'power2.in', duration: lockupExit
      }, lockupRelease)

      if (!reducedMotion) {
        const build = cut - lockupStart
        timeline.from(beats, {
          opacity: 0, y: 16, duration: build * 0.76, stagger: { amount: build * 0.24 }, ease: 'power3.out', force3D: true
        }, lockupStart)
        if (replay) {
          timeline.from(select('[data-reticle]'), { rotation: 54, duration: build, ease: 'expo.out' }, lockupStart)
        }
      }

      gsap.set(root.current, { visibility: 'visible' })
      timeline.set(root.current, { visibility: 'hidden' }, 'end')
    }, root)

    return () => ctx.revert()
  }, [axis, isSlam, liveStinger, replay, speed, stingerKey, style])

  if (!stinger) return null

  const masks = SHUTTER_MASKS[axis] || [undefined]

  return (
    <div ref={root} aria-hidden="true" className="pointer-events-none invisible fixed inset-0 z-50 overflow-hidden">
      {style !== 'fade' && masks.map((mask, index) => <StingerBlade key={index} palette={palette} accent clipPath={mask} geometry={geometry} />)}
      {masks.map((mask, index) => <StingerBlade key={index} palette={palette} clipPath={mask} geometry={geometry} />)}
      <div data-stinger-dissolve className="absolute inset-0 invisible"
        style={{ background: `radial-gradient(ellipse at 50% 45%, ${palette.blade}, ${palette.ink} 80%)` }} />
      <EmblemLockup stinger={stinger} branding={branding} palette={palette} replay={replay} />
    </div>
  )
}

export default BroadcastStingerOverlay
