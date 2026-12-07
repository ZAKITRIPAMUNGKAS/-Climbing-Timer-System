import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { Radio, RotateCcw, Star } from 'lucide-react'
import { resolveStingerTiming } from '../../lib/broadcastMotion'
import { playStingerSfx } from '../../lib/broadcastAudio'
import { TripleSlashAccent } from './BroadcastSvgsAndChrome'

const PALETTES = {
  cobalt: { blade: '#142b65', light: '#72d8ff', edge: '#228cb5', ribbon: '#E11D2E', ink: '#060e25' },
  crimson: { blade: '#422236', light: '#ff899c', edge: '#ae2541', ribbon: '#F59E0B', ink: '#140d1c' },
  gold: { blade: '#4a3721', light: '#ffdd89', edge: '#ab7825', ribbon: '#E11D2E', ink: '#15121a' },
  emerald: { blade: '#174644', light: '#64e8bb', edge: '#20896e', ribbon: '#F59E0B', ink: '#061c21' }
}

const BLADE_TRAVEL = {
  'diagonal-wipe': { enter: { xPercent: -118, skewX: -16 }, exit: { xPercent: 118, skewX: -16 }, rest: { xPercent: 0, skewX: -16 }, ease: 'power2.inOut', exitEase: 'power2.inOut' },
  'replay-wipe': { enter: { xPercent: 118, skewX: 12 }, exit: { xPercent: -118, skewX: 12 }, rest: { xPercent: 0, skewX: 12 } },
  'kinetic-slam': { enter: { yPercent: -115, scale: 1.08 }, exit: { yPercent: 115, scale: 1.08 }, rest: { yPercent: 0, scale: 1 } },
  'peak-reveal': { enter: { scale: 0 }, exit: { scale: 0 }, rest: { scale: 1 }, ease: 'expo.out' },
  fade: { enter: { opacity: 0 }, exit: { opacity: 0 }, rest: { opacity: 1 } }
}

// 5-slat vertical aero shutter & 2-door center split with slight subpixel overlap
const SHUTTER_MASKS = {
  horizontal: ['inset(0 49.7% 0 0)', 'inset(0 0 0 49.7%)'],
  vertical: [
    'inset(0 79.6% 0 0)',
    'inset(0 59.6% 0 19.8%)',
    'inset(0 39.6% 0 39.8%)',
    'inset(0 19.6% 0 59.8%)',
    'inset(0 0 0 79.8%)'
  ]
}
const PEAK_MASK = 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)'

function animateBlade(timeline, blade, travel, { cover, reveal, total }, layerIdx, totalLayers) {
  const step = totalLayers > 1 ? layerIdx / (totalLayers - 1) : 0
  const start = step * cover * 0.24
  const leave = reveal + (1 - step) * (total - reveal) * 0.14
  gsap.set(blade, { ...travel.enter, force3D: true })
  timeline
    .to(blade, {
      ...travel.rest,
      duration: Math.max(0.14, cover - start),
      ease: travel.ease || 'power4.out'
    }, start)
    .to(blade, {
      ...travel.exit,
      duration: Math.max(0.18, total - leave),
      ease: travel.exitEase || 'expo.inOut'
    }, leave)
}

function StingerBlade({ palette, layer = 'primary', clipPath, geometry }) {
  const isDiagonal = geometry === 'diagonal'
  const isPeak = geometry === 'peak'
  const isSlam = geometry === 'slam'
  const inset = clipPath || geometry === 'fade' ? 'inset-0' : isPeak ? '-inset-[55%]' : '-inset-x-[14%] -inset-y-[5%]'

  const bgStyle =
    isDiagonal
      ? { background: `linear-gradient(108deg, ${palette.ink} 18%, ${palette.blade} 100%)` }
      : layer === 'ribbon'
      ? { background: `linear-gradient(148deg, ${palette.ribbon}, ${palette.edge} 68%, ${palette.light})` }
      : layer === 'accent'
      ? { background: `linear-gradient(148deg, ${palette.ink} 10%, ${palette.edge} 58%, ${palette.light})` }
      : { background: `radial-gradient(ellipse at 50% 42%, ${palette.blade}, ${palette.ink} 78%)` }

  return (
    <div
      data-stinger-blade
      data-layer={layer}
      className={`absolute ${inset} overflow-hidden will-change-transform`}
      style={{ clipPath: clipPath || (isPeak ? PEAK_MASK : undefined) }}
    >
      <div className="absolute inset-0" style={bgStyle} />
      {isDiagonal && (
        <>
          <div
            className="absolute inset-y-0 right-0 w-1/2 bg-cover bg-right opacity-30"
            style={{
              backgroundImage: "url('/hero-landing.jpg')",
              maskImage: 'linear-gradient(90deg, transparent 14%, black 86%)'
            }}
          />
          <div className="absolute inset-y-0 left-0 w-2" style={{ background: palette.light }} />
          <div className="absolute inset-y-0 right-0 w-5" style={{ background: palette.ribbon }} />
        </>
      )}
      {layer === 'primary' && !isDiagonal && (
        <>
          <div
            className="absolute inset-0"
            style={{
              background: `repeating-linear-gradient(${isSlam ? 105 : 148}deg, transparent 0 42px, rgba(211, 233, 255, 0.085) 43px, transparent 44px 88px)`
            }}
          />
          <div
            className="absolute inset-0 opacity-55"
            style={{
              background: `radial-gradient(circle at 50% 50%, ${palette.light}30 0%, transparent 54%)`
            }}
          />
          <div
            className="absolute inset-y-0 right-0 w-4 opacity-95"
            style={{ background: `linear-gradient(180deg, transparent, ${palette.light}, transparent)` }}
          />
          <div
            className="absolute inset-y-0 left-0 w-3 opacity-90"
            style={{ background: `linear-gradient(180deg, transparent, ${palette.ribbon}, transparent)` }}
          />
        </>
      )}
      {layer === 'primary' && (
        <>
          {/* carbon-fibre weave */}
          <div
            className="absolute inset-0 opacity-40"
            style={{
              background: 'repeating-linear-gradient(45deg, rgba(255,255,255,0.045) 0 2px, transparent 2px 6px), repeating-linear-gradient(-45deg, rgba(0,0,0,0.35) 0 2px, transparent 2px 6px)'
            }}
          />
          {/* obsidian edge vignette */}
          <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 50%, transparent 40%, rgba(0,0,0,0.55) 100%)' }} />
          {/* diagonal specular light sweep */}
          <div
            data-stinger-spec
            className="absolute -inset-y-[20%] left-0 w-[34%] will-change-transform"
            style={{
              transform: 'translateX(-120%) skewX(-24deg)',
              background: `linear-gradient(90deg, transparent, ${palette.light}22 30%, rgba(255,255,255,0.55) 50%, ${palette.light}22 70%, transparent)`,
              mixBlendMode: 'screen'
            }}
          />
          {/* precision hairlines */}
          <div className="absolute inset-x-0 top-[12%] h-px opacity-40" style={{ background: `linear-gradient(90deg, transparent, ${palette.light}, transparent)` }} />
          <div className="absolute inset-x-0 bottom-[12%] h-px opacity-40" style={{ background: `linear-gradient(90deg, transparent, ${palette.ribbon}, transparent)` }} />
        </>
      )}
    </div>
  )
}

function TelemetryTicks({ palette }) {
  return (
    <div aria-hidden="true" className="flex items-end justify-center gap-[5px]">
      {Array.from({ length: 21 }, (_, i) => (
        <span
          key={i}
          className="block w-[2px]"
          style={{
            height: i % 5 === 0 ? 14 : 7,
            background: i === 10 ? palette.ribbon : palette.light,
            opacity: i % 5 === 0 ? 0.9 : 0.45
          }}
        />
      ))}
    </div>
  )
}

function EmblemLockup({ stinger, branding, palette, replay, diagonal }) {
  const live = stinger.variant === 'live-return'
  const highlight = stinger.accent === 'gold' || stinger.variant === 'highlight'
  const ReplayIcon = live ? Radio : highlight ? Star : RotateCcw
  const headline = stinger.label || (replay
    ? live ? 'BACK TO LIVE' : highlight ? 'OFFICIAL HIGHLIGHT' : 'INSTANT REPLAY'
    : 'SIRKUIT PANJAT TEBING SOLO RAYA 2026')
  const sublabel = stinger.sublabel || (replay && (live ? 'LIVE CAMERA FEED' : highlight ? 'OFFICIAL HIGHLIGHT' : 'SLOW MOTION · 0.5×'))
  const logo = branding?.headerLogos?.[0] || '/logo.jpeg'

  if (diagonal) {
    return (
      <div className="broadcast-safe absolute grid place-items-center text-center text-white">
        <div data-lockup className="flex max-w-[1160px] flex-col items-center gap-6">
          <img src={logo} alt="" className="size-24 rounded-xl border border-white/80 bg-white object-contain p-2 shadow-[0_0_0_4px_rgba(0,0,0,0.35),0_18px_40px_rgba(0,0,0,0.55)]" />
          <div className="bc-display text-balance break-words text-[68px] font-black italic uppercase leading-none">
            {headline}
          </div>
          {sublabel && <p className="text-xl font-bold uppercase tracking-[0.14em]" style={{ color: palette.light }}>{sublabel}</p>}
          <TelemetryTicks palette={palette} />
        </div>
      </div>
    )
  }

  return (
    <div className="broadcast-safe absolute flex items-center justify-center text-center text-white">
      <div data-lockup className="relative isolate flex max-w-[1260px] flex-col items-center gap-5 will-change-transform">
        <svg viewBox="0 0 650 380" className="absolute left-1/2 top-1/2 -z-10 w-[680px] -translate-x-1/2 -translate-y-1/2"
          fill="none" stroke={palette.light} aria-hidden="true">
          <path d="M325 16 625 112v119L325 365 25 231V112Z" opacity=".24" />
          <path d="M325 35 602 125v90L325 345 48 215v-90Z" opacity=".16" />
          <path d="M16 277 188 169l55 37L325 91l111 130 44-34 153 90M204 267l121-151 94 114" opacity=".32" strokeWidth="2" />
          <path d="M274 33 325 16l51 17M274 342l51 23 51-23M6 150v62m638-62v62" opacity=".65" strokeWidth="3" />
        </svg>
        <div data-emblem-beat className="flex items-center justify-center gap-5">
          <div className="relative grid h-28 w-28 place-items-center">
            <svg data-reticle viewBox="0 0 112 112" className="absolute inset-0 h-full w-full">
              <circle cx="56" cy="56" r="48" fill="none" stroke={palette.light} strokeWidth="2" strokeDasharray="3 7" />
              <circle cx="56" cy="56" r="40" fill="none" stroke={palette.ribbon} strokeWidth="1" opacity=".7" />
              <path d="M56 2v16m0 76v16M2 56h16m76 0h16" fill="none" stroke="white" strokeWidth="3" />
              <path d="M20 20l8 0m-8 0l0 8M92 20l-8 0m8 0l0 8M20 92l8 0m-8 0l0-8M92 92l-8 0m8 0l0-8" fill="none" stroke={palette.light} strokeWidth="2" />
            </svg>
            {replay ? (
              <>
                <span className="grid h-[68px] w-[68px] place-items-center rounded-full bg-white shadow-xl" style={{ color: palette.ink }}>
                  <ReplayIcon size={32} />
                </span>
                <span className="absolute -bottom-1 -right-2 h-10 w-10 rounded-lg bg-white p-1">
                  <img src={logo} alt="" className="h-full w-full object-contain" />
                </span>
              </>
            ) : (
              <span className="grid h-[72px] w-[72px] place-items-center rounded-xl border-2 border-white/90 bg-white p-2 shadow-[0_0_0_3px_rgba(0,0,0,0.4),0_16px_36px_rgba(0,0,0,0.55)]">
                <img src={logo} alt="" className="h-full w-full object-contain" />
              </span>
            )}
          </div>
          <TripleSlashAccent color={palette.light} className="h-12" size="lg" />
        </div>
        <div data-emblem-beat className="bc-display relative text-balance break-words text-[clamp(36px,4.3vw,84px)] font-black italic uppercase leading-[0.98] tracking-tight drop-shadow-[0_10px_28px_rgba(0,0,0,0.65)]">
          {headline}
          <div
            data-stinger-sweep
            aria-hidden="true"
            className="mx-auto mt-3 h-1.5 w-56 rounded-full"
            style={{ background: `linear-gradient(90deg, transparent, ${palette.ribbon}, ${palette.light}, #ffffff, ${palette.edge}, transparent)` }}
          />
        </div>
        {(sublabel || replay) && (
          <div data-emblem-beat className="flex flex-wrap items-center justify-center gap-3">
            {replay && <span className="rounded-full bg-[#E11D2E] px-4 py-1.5 text-sm font-black uppercase tracking-widest">{live ? 'LIVE' : 'REPLAY'}</span>}
            {sublabel && <span className="rounded-full border bg-black/25 px-4 py-1.5 text-sm font-black uppercase tracking-[0.18em]" style={{ borderColor: palette.edge, color: palette.light }}>{sublabel}</span>}
          </div>
        )}
        <div data-emblem-beat><TelemetryTicks palette={palette} /></div>
      </div>
    </div>
  )
}

export function BroadcastStingerOverlay({ stinger, branding, sfxMuted = false, sfxVolume = 0.65 }) {
  const root = useRef(null)
  const sfxRef = useRef({ muted: sfxMuted, volume: sfxVolume })
  sfxRef.current = { muted: sfxMuted, volume: sfxVolume }
  const style = stinger?.style || 'diagonal-wipe'
  const speed = stinger?.speed
  const stingerKey = stinger?.key ?? stinger?.ephemeralId ?? stinger?.nonce
  const liveStinger = Boolean(stinger)
  const palette = PALETTES[stinger?.accent] || PALETTES.cobalt
  const replay = style === 'replay-wipe'
  const diagonal = style === 'diagonal-wipe'
  const axis = style === 'center-split' ? 'horizontal'
    : style === 'vertical-shutter' || style === 'shutter-split' ? 'vertical' : null
  const isSlam = style === 'kinetic-slam'
  const geometry = diagonal ? 'diagonal' : style === 'peak-reveal' ? 'peak' : isSlam ? 'slam' : style === 'fade' ? 'fade' : 'wipe'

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
        animateBlade(timeline, select('[data-stinger-dissolve]'), BLADE_TRAVEL.fade, timing, 0, 1)
      } else {
        gsap.set(select('[data-stinger-dissolve]'), { visibility: 'hidden' })
        const blades = select('[data-stinger-blade]')
        blades.forEach((blade, index) => {
          if (axis === 'vertical') {
            // 5-slat wave shutter: alternating top/bottom entry with staggered cascade
            const fromY = index % 2 === 0 ? -105 : 105
            const slatStart = (index / Math.max(1, blades.length - 1)) * (cover * 0.25)
            const slatLeave = reveal + (index / Math.max(1, blades.length - 1)) * ((total - reveal) * 0.22)
            gsap.set(blade, { yPercent: fromY, force3D: true })
            timeline
              .to(blade, { yPercent: 0, duration: Math.max(0.16, cover - slatStart), ease: 'power4.out' }, slatStart)
              .to(blade, { yPercent: -fromY, duration: Math.max(0.18, total - slatLeave), ease: 'expo.inOut' }, slatLeave)
          } else if (axis === 'horizontal') {
            const offset = index % 2 === 0 ? -56 : 56
            animateBlade(timeline, blade, { enter: { xPercent: offset }, exit: { xPercent: offset }, rest: { xPercent: 0 } }, timing, index, blades.length)
          } else {
            animateBlade(timeline, blade, BLADE_TRAVEL[style] || BLADE_TRAVEL['diagonal-wipe'], timing, index, blades.length)
          }
        })
      }

      const lockupStart = diagonal ? cover : cover * 0.48
      const lockupRelease = diagonal ? reveal - 0.1 : Math.max(cut + 0.16, reveal - 0.04)
      const lockupExit = diagonal ? 0.1 : Math.max(0.16, (total - reveal) * 0.58)
      const animateScale = !reducedMotion && !diagonal
      timeline.fromTo(lockup, { opacity: 0, scale: animateScale ? (isSlam ? 1.12 : 0.9) : 1 }, {
        opacity: 1, scale: 1, force3D: true, ease: 'expo.out',
        duration: diagonal ? Math.min(0.16, (cut - cover) * 0.85) : Math.max(0.18, cut - lockupStart)
      }, lockupStart).to(lockup, {
        opacity: 0, scale: animateScale ? 1.05 : 1, ease: 'power2.in', duration: lockupExit
      }, lockupRelease)

      if (!reducedMotion && !diagonal) {
        const build = Math.max(0.18, cut - lockupStart)
        timeline.from(beats, {
          opacity: 0, y: 20, duration: build * 0.78, stagger: { amount: build * 0.24 }, ease: 'power3.out', force3D: true
        }, lockupStart)
        timeline.from(select('[data-reticle]'), { rotation: replay ? 72 : -90, duration: build, ease: 'expo.out' }, lockupStart)
        timeline.fromTo(
          select('[data-stinger-sweep]'),
          { scaleX: 0, opacity: 0.2 },
          { scaleX: 1.3, opacity: 1, duration: Math.max(0.24, build * 0.9), ease: 'expo.out' },
          lockupStart + build * 0.15
        )
      }

      if (!reducedMotion) {
        timeline.fromTo(
          select('[data-stinger-spec]'),
          { xPercent: -140 },
          { xPercent: 460, duration: Math.max(0.3, reveal - cover * 0.2), ease: 'power2.inOut', stagger: 0.04 },
          cover * 0.2
        )
      }
      if (!reducedMotion && !sfxRef.current.muted) {
        playStingerSfx({
          style,
          variant: stinger?.variant,
          accent: stinger?.accent,
          volume: sfxRef.current.volume,
          muted: sfxRef.current.muted,
          cutSeconds: cut
        })
      }

      gsap.set(root.current, { visibility: 'visible' })
      timeline.set(root.current, { visibility: 'hidden' }, 'end')
    }, root)

    return () => ctx.revert()
  }, [axis, diagonal, isSlam, liveStinger, replay, speed, stingerKey, style])

  if (!stinger) return null

  const masks = SHUTTER_MASKS[axis] || [undefined]

  return (
    <div ref={root} aria-hidden="true" className="pointer-events-none invisible fixed inset-0 z-50 overflow-hidden">
      {!axis && !diagonal && style !== 'fade' && (
        <>
          <StingerBlade palette={palette} layer="ribbon" geometry={geometry} />
          <StingerBlade palette={palette} layer="accent" geometry={geometry} />
        </>
      )}
      {masks.map((mask, index) => (
        <StingerBlade key={index} palette={palette} layer="primary" clipPath={mask} geometry={geometry} />
      ))}
      <div data-stinger-dissolve className="absolute inset-0 invisible"
        style={{ background: `radial-gradient(ellipse at 50% 45%, ${palette.blade}, ${palette.ink} 80%)` }} />
      <EmblemLockup stinger={stinger} branding={branding} palette={palette} replay={replay} diagonal={diagonal} />
    </div>
  )
}

export default BroadcastStingerOverlay
