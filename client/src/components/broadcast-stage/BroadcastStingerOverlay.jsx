import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { Radio, RotateCcw, Star } from 'lucide-react'
import { resolveStingerTiming, GSAP_EASE } from '../../lib/broadcastMotion'
import { TripleSlashAccent } from './BroadcastSvgsAndChrome'

const PALETTES = {
  cobalt: { gradient: 'from-[#040D29] via-[#0A2472] to-[#1D4ED8]', blade: '#0A2472', light: '#38BDF8', ink: '#061338' },
  crimson: { gradient: 'from-[#210812] via-[#871828] to-[#DB2948]', blade: '#871828', light: '#FB7185', ink: '#4C0519' },
  gold: { gradient: 'from-[#1F1406] via-[#66400B] to-[#9B6214]', blade: '#88561A', light: '#F5C542', ink: '#271804' },
  emerald: { gradient: 'from-[#03221F] via-[#075B49] to-[#047857]', blade: '#075B49', light: '#34D399', ink: '#022C22' }
}
const LAYER_HINT = { willChange: 'transform, opacity' }
const PEAK_CLOSED = 'polygon(50% 49%, 51% 50%, 50% 51%, 49% 50%)'
const PEAK_OPEN = 'polygon(50% -52%, 152% 50%, 50% 152%, -52% 50%)'
const GATE_MASKS = {
  vertical: ['inset(0 0 50% 0)', 'inset(50% 0 0 0)'],
  horizontal: ['inset(0 50% 0 0)', 'inset(0 0 0 50%)']
}

function StingerCurtain({ palette }) {
  return (
    <div data-curtain className={`absolute inset-0 overflow-hidden bg-gradient-to-br ${palette.gradient}`} style={LAYER_HINT}>
      <div className="absolute inset-0 bg-[repeating-linear-gradient(-26deg,transparent_0px,transparent_38px,rgba(255,255,255,0.12)_39px,transparent_40px)] opacity-40" />
      <svg viewBox="0 0 1920 320" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[30%] w-full opacity-20">
        <path d="M0 320 500 122 690 206 1050 30 1258 170 1440 106 1920 320M696 320 1050 30 1140 208 1258 170 1418 320" fill="none" stroke="white" strokeWidth="2" />
      </svg>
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
      <div data-lockup className="relative flex max-w-[1400px] flex-col items-center gap-5" style={LAYER_HINT}>
        <div data-emblem-beat className="flex items-center justify-center gap-5" style={LAYER_HINT}>
          {replay ? (
            <div className="relative grid h-28 w-28 place-items-center">
              <svg data-reticle viewBox="0 0 112 112" className="absolute inset-0 h-full w-full" style={LAYER_HINT}>
                <circle cx="56" cy="56" r="48" fill="none" stroke={palette.light} strokeWidth="2" strokeDasharray="3 7" />
                <path d="M56 2v16m0 76v16M2 56h16m76 0h16" fill="none" stroke="white" strokeWidth="3" />
              </svg>
              <span className="grid h-[68px] w-[68px] place-items-center rounded-full bg-white shadow-xl" style={{ color: palette.ink }}><ReplayIcon size={32} /></span>
              <span className="absolute -bottom-1 -right-2 h-10 w-10 rounded-lg bg-white p-1"><img src={logo} alt="" className="h-full w-full object-contain" /></span>
            </div>
          ) : (
            <span className="h-24 w-24 rounded-xl border border-white bg-white p-2 shadow-2xl"><img src={logo} alt="" className="h-full w-full object-contain" /></span>
          )}
          <TripleSlashAccent color={palette.light} className="h-12" size="lg" />
        </div>
        {(sublabel || replay) && (
          <div data-emblem-beat className="flex items-center justify-center gap-3" style={LAYER_HINT}>
            {replay && <span className="rounded-full bg-[#E11D2E] px-4 py-1.5 text-sm font-black uppercase tracking-widest">{live ? 'LIVE' : 'REPLAY'}</span>}
            {sublabel && <span className="rounded-full bg-white px-4 py-1.5 text-sm font-black uppercase tracking-[0.18em]" style={{ color: palette.ink }}>{sublabel}</span>}
          </div>
        )}
        <div data-emblem-beat className="bc-display text-[clamp(36px,5vw,100px)] font-black italic uppercase leading-none tracking-tight drop-shadow-lg" style={LAYER_HINT}>{headline}</div>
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
  const isFade = style === 'fade'
  const isPeak = style === 'peak-reveal'
  const isSlam = style === 'kinetic-slam'
  const hasBlades = !axis && !isFade && !isPeak && !isSlam

  useLayoutEffect(() => {
    if (!liveStinger) return

    const context = gsap.context(() => {
      const { coverMs, cutMs, revealMs, totalMs } = resolveStingerTiming(style, speed)
      const cover = coverMs / 1000
      const cut = cutMs / 1000
      const reveal = revealMs / 1000
      const total = totalMs / 1000
      const exit = total - reveal
      const select = gsap.utils.selector(root)
      const curtain = select('[data-curtain]')
      const matte = select('[data-matte]')
      const lockup = select('[data-lockup]')
      const beats = select('[data-emblem-beat]')
      const sheen = select('[data-stinger-sheen]')
      const timeline = gsap.timeline()
        .addLabel('cover', cover)
        .addLabel('cut', cut)
        .addLabel('reveal', reveal)
        .addLabel('end', total)

      if (axis) {
        gsap.set(curtain, { opacity: 0 })
        const property = axis === 'vertical' ? 'yPercent' : 'xPercent'
        const travel = axis === 'vertical' ? 55 : 60
        select('[data-gate]').forEach((gate, index) => {
          const offset = index === 0 ? -travel : travel
          timeline.fromTo(gate, { [property]: offset }, { [property]: 0, ease: GSAP_EASE.out, duration: cover }, 0)
            .to(gate, { [property]: offset, ease: GSAP_EASE.inOut, duration: exit }, 'reveal')
        })
        timeline.set(curtain, { opacity: 1 }, 'cover')
          .set(curtain, { opacity: 0 }, 'reveal')
      } else if (hasBlades) {
        const delays = [0, 0.033, 0.067]
        select('[data-blade]').forEach((blade, index) => {
          const delay = delays[index]
          timeline.fromTo(blade, { xPercent: -125, skewX: -15 }, {
            xPercent: 0, ease: GSAP_EASE.inOut, duration: cover - delay
          }, delay).to(blade, {
            xPercent: 125, ease: GSAP_EASE.inOut, duration: exit - delay
          }, reveal + delay)
        })
        timeline.fromTo(curtain, { xPercent: -104 }, { xPercent: 0, ease: GSAP_EASE.inOut, duration: cover - delays[2] }, delays[2])
          .to(curtain, { xPercent: 104, ease: GSAP_EASE.inOut, duration: exit }, 'reveal')
      } else if (isPeak) {
        timeline.fromTo(curtain, { clipPath: PEAK_CLOSED, scale: 0.86 }, {
          clipPath: PEAK_OPEN, scale: 1, ease: GSAP_EASE.out, duration: cover
        }, 0).to(curtain, { clipPath: PEAK_CLOSED, scale: 0.86, ease: GSAP_EASE.inOut, duration: exit }, 'reveal')
      } else if (isSlam) {
        timeline.fromTo(curtain, { scale: 1.28, opacity: 0 }, { scale: 1, opacity: 1, duration: cover, ease: GSAP_EASE.out }, 0)
          .to(curtain, { scale: 0.94, opacity: 0, duration: exit, ease: GSAP_EASE.inOut }, 'reveal')
        timeline.fromTo(select('[data-speedlines]'), { xPercent: -34, scale: 1.28, opacity: 0 }, {
          xPercent: 0, scale: 1, opacity: 0.65, duration: cover, ease: GSAP_EASE.out
        }, 0).to(select('[data-speedlines]'), { xPercent: 35, scale: 0.94, opacity: 0, duration: exit }, 'reveal')
      } else {
        timeline.fromTo(curtain, { opacity: 0 }, { opacity: 1, duration: cover, ease: GSAP_EASE.inOut }, 0)
          .to(curtain, { opacity: 0, duration: exit, ease: GSAP_EASE.inOut }, 'reveal')
      }

      if (isPeak || isSlam) {
        timeline.fromTo(matte, { opacity: 0 }, { opacity: 1, duration: cover, ease: GSAP_EASE.in }, 0)
          .to(matte, { opacity: 0, duration: exit, ease: GSAP_EASE.inOut }, 'reveal')
      }

      timeline.fromTo(lockup, { scale: isSlam ? 1.28 : 0.88 }, {
        scale: 1, duration: cut - cover * 0.5, ease: GSAP_EASE.out
      }, cover * 0.5).to(lockup, { opacity: 0, scale: 0.94, duration: exit * 0.65, ease: GSAP_EASE.in }, 'reveal')
      const build = cut - cover * 0.58
      timeline.fromTo(beats, { opacity: 0, y: 14 }, {
        opacity: 1, y: 0, duration: build * 0.68, stagger: { amount: build * 0.32 }, ease: GSAP_EASE.data
      }, cover * 0.58)

      if (replay) {
        timeline.fromTo(select('[data-reticle]'), { rotation: 68 }, {
          rotation: -115, duration: reveal - cover * 0.58, ease: GSAP_EASE.data
        }, cover * 0.58)
      }

      const crest = Math.min(0.065, (reveal - cut) / 3)
      timeline.fromTo(sheen, { opacity: 0, scaleX: axis === 'horizontal' ? 0.4 : 1 }, {
        opacity: isFade ? 0.38 : 0.85, scaleX: 1, duration: crest, ease: GSAP_EASE.out
      }, 'cut').to(sheen, { opacity: 0, duration: crest * 2, ease: GSAP_EASE.data }, cut + crest)
      if (hasBlades) {
        timeline.fromTo(sheen, { xPercent: -200 }, { xPercent: 650, duration: reveal - cut, ease: 'none' }, 'cut')
      }
      if (isFade) {
        timeline.to(lockup, { scale: 1.045, duration: crest, ease: GSAP_EASE.out }, 'cut')
          .to(lockup, { scale: 1, duration: crest * 2, ease: GSAP_EASE.data }, cut + crest)
      }
      timeline.set(root.current, { visibility: 'hidden' }, 'end')
    }, root)

    return () => context.revert()
  }, [axis, hasBlades, isFade, isPeak, isSlam, liveStinger, replay, speed, stingerKey, style])

  if (!stinger) return null

  return (
    <div ref={root} aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden" style={LAYER_HINT}>
      {(isPeak || isSlam) && <div data-matte className="absolute inset-0 bg-[#040D29]" style={LAYER_HINT} />}
      {hasBlades && [palette.light, '#F8FAFF', palette.blade].map((color, index) => (
        <div data-blade key={index} className="absolute -inset-x-[18%] -inset-y-5"
          style={{ ...LAYER_HINT, backgroundColor: color, transform: 'translateX(-125%) skewX(-15deg)' }} />
      ))}
      {axis && GATE_MASKS[axis].map((clipPath, index) => (
        <div data-gate key={clipPath} className={`absolute inset-0 bg-gradient-to-br ${palette.gradient}`}
          style={{ ...LAYER_HINT, clipPath, transform: `translate${axis === 'vertical' ? 'Y' : 'X'}(${index === 0 ? '-' : ''}${axis === 'vertical' ? 55 : 60}%)` }} />
      ))}
      <StingerCurtain palette={palette} />
      {isSlam && <div data-speedlines className="absolute -inset-x-[20%] inset-y-0 bg-[repeating-linear-gradient(-17deg,transparent_0px,transparent_78px,rgba(255,255,255,0.32)_80px,transparent_84px)]" style={LAYER_HINT} />}
      <EmblemLockup stinger={stinger} branding={branding} palette={palette} replay={replay} />
      <div data-stinger-sheen className={`absolute ${hasBlades ? 'inset-y-0 left-0 w-1/5 -skew-x-12' : 'inset-0'}`}
        style={{
          ...LAYER_HINT,
          opacity: 0,
          background: isFade ? 'radial-gradient(ellipse, transparent 5%, #020617 85%)'
            : axis ? `linear-gradient(${axis === 'horizontal' ? 90 : 180}deg, transparent 48%, ${palette.light} 49.8%, #fff 50%, ${palette.light} 50.2%, transparent 52%)`
            : 'linear-gradient(90deg, transparent, rgba(255,255,255,0.65), transparent)'
        }} />
    </div>
  )
}

export default BroadcastStingerOverlay
