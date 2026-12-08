import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { resolveStingerTiming } from '../../lib/broadcastMotion'
import { playStingerSfx } from '../../lib/broadcastAudio'

const PALETTES = {
  cobalt: { surface: '#08173B', paper: '#F4F5F7', accent: '#DC1C2E', ink: '#090D16', muted: '#94A3B8' },
  crimson: { surface: '#0B0D12', paper: '#F4F5F7', accent: '#DC1C2E', ink: '#090D16', muted: '#A1A1AA' },
  gold: { surface: '#111214', paper: '#F4F5F7', accent: '#EAB308', ink: '#090D16', muted: '#A1A1AA' },
  emerald: { surface: '#081C18', paper: '#F4F5F7', accent: '#10B981', ink: '#07120F', muted: '#94A3B8' }
}

const SHUTTER_MASKS = {
  horizontal: ['inset(0 49.8% 0 0)', 'inset(0 0 0 49.8%)'],
  vertical: [
    'inset(0 83.1% 0 0)',
    'inset(0 66.4% 0 16.5%)',
    'inset(0 49.7% 0 33.2%)',
    'inset(0 33.0% 0 49.9%)',
    'inset(0 16.3% 0 66.6%)',
    'inset(0 0 0 83.3%)'
  ]
}

const PEAK_MASK = 'polygon(50% 0%, 100% 34%, 100% 100%, 0% 100%, 0% 34%)'
const PHOTO_DIAGONAL_CLIP = 'polygon(18% 0, 100% 0, 100% 100%, 0% 100%)'

function EditorialStage({ stinger, branding, palette, replay, className = 'absolute inset-0' }) {
  const live = stinger.variant === 'live-return'
  const highlight = stinger.accent === 'gold' || stinger.variant === 'highlight'
  const headline =
    stinger.label ||
    (replay
      ? live
        ? 'BACK TO LIVE'
        : highlight
        ? 'OFFICIAL HIGHLIGHT'
        : 'INSTANT REPLAY'
      : branding?.eventSubtitle || 'SOLO RAYA 2026')
  const sublabel =
    stinger.sublabel ||
    (replay ? (live ? 'LIVE CAMERA FEED' : highlight ? 'MOMEN PILIHAN' : 'VIDEO REPLAY') : branding?.eventTitle || 'KEJUARAAN PANJAT TEBING')
  const tagText = replay
    ? live
      ? 'LIVE'
      : highlight
      ? 'HIGHLIGHT'
      : 'REPLAY'
    : 'LIVE'
  const logo = branding?.headerLogos?.[0] || '/logo.jpeg'
  const orgName = branding?.organizationName || 'FPTI KARANGANYAR'
  const orgTagline = branding?.officialLabel || 'OFFICIAL BROADCAST'
  const footerEvent =
    [branding?.kicker, branding?.eventTitle, branding?.eventSubtitle].filter(Boolean).join(' · ') ||
    'SIRKUIT PANJAT TEBING · 2026'
  const channelName = branding?.channelName || 'FPTI LIVE'
  const tagInk = palette.accent === '#EAB308' ? '#090D16' : '#FFFFFF'
  const headlineLen = String(headline).length
  const headlineSizeCls = headlineLen > 22 ? 'text-[72px]' : headlineLen > 14 ? 'text-[92px]' : 'text-[116px]'

  return (
    <div
      data-lockup
      className={`${className} overflow-hidden select-none text-white`}
      style={{ backgroundColor: palette.surface }}
    >
      {/* Right Asymmetric Diagonal Photo Panel (42% width) */}
      <div className="pointer-events-none absolute inset-y-0 right-0 w-[42%]">
        <div
          className="absolute inset-0"
          style={{ clipPath: PHOTO_DIAGONAL_CLIP, backgroundColor: palette.accent }}
        />
        <div
          className="absolute inset-y-0 right-0 left-[10px]"
          style={{ clipPath: PHOTO_DIAGONAL_CLIP, backgroundColor: palette.paper }}
        />
        <div
          className="absolute inset-y-0 right-0 left-[14px] overflow-hidden"
          style={{ clipPath: PHOTO_DIAGONAL_CLIP, backgroundColor: palette.ink }}
        >
          <img
            data-photo-push
            src="/hero-landing.jpg"
            alt=""
            className="h-full w-full object-cover object-[82%_26%] contrast-110 saturate-95 brightness-95 will-change-transform"
          />
          <div
            className="absolute inset-0 mix-blend-multiply opacity-25"
            style={{ backgroundColor: replay ? palette.accent : palette.surface }}
          />
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(90deg, ${palette.surface} 0%, ${palette.surface}80 18%, transparent 48%)`
            }}
          />
        </div>
      </div>

      {/* Left Editorial Typography Grid (~60% width) */}
      <div className="relative z-10 flex h-full w-[60%] flex-col justify-between px-20 py-14">
        {/* Top Row: Clean Uncropped Logo + Organization Identity */}
        <div data-editorial-top className="flex items-center gap-5">
          <div className="flex size-16 shrink-0 items-center justify-center bg-white p-2">
            <img src={logo} alt="" className="h-full w-full object-contain" />
          </div>
          <div className="h-10 w-px bg-white/25" aria-hidden="true" />
          <div className="bc-data space-y-0.5 uppercase">
            <div className="text-sm font-bold tracking-[0.2em] text-white">{orgName}</div>
            <div className="text-xs font-semibold tracking-[0.22em]" style={{ color: palette.muted }}>
              {orgTagline}
            </div>
          </div>
        </div>

        {/* Center-Left Hero: Compact Solid Tag + Monumental Flush-Left Headline */}
        <div className="space-y-5">
          <div data-editorial-meta className="flex flex-wrap items-center gap-3">
            <span
              className="bc-data inline-flex items-center px-3 py-1 text-xs font-bold uppercase tracking-[0.22em]"
              style={{ backgroundColor: palette.accent, color: tagInk }}
            >
              {tagText}
            </span>
            {sublabel && (
              <span className="bc-data text-sm font-semibold uppercase tracking-[0.18em] text-slate-200">
                {sublabel}
              </span>
            )}
          </div>

          <div className="overflow-hidden">
            <div
              data-headline-line
              className={`bc-display max-w-[95%] font-black italic uppercase leading-[0.92] tracking-[-0.04em] text-white will-change-transform ${headlineSizeCls}`}
            >
              {headline}
            </div>
          </div>

          <div data-editorial-rule className="h-1 w-24" style={{ backgroundColor: palette.accent }} />
        </div>

        {/* Bottom Row: Thin Architectural Rule & Broadcast Metadata */}
        <div data-editorial-bottom className="space-y-3">
          <div className="h-px w-full bg-white/20" aria-hidden="true" />
          <div className="bc-data flex items-center justify-between text-xs font-semibold uppercase tracking-[0.22em]">
            <span className="text-slate-300">{footerEvent}</span>
            <span style={{ color: palette.muted }}>{channelName}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export function BroadcastStingerOverlay({
  stinger,
  branding,
  sfxMuted = false,
  sfxVolume = 0.65,
  onComplete,
  respectReducedMotion = false
}) {
  const root = useRef(null)
  const sfxRef = useRef({ muted: sfxMuted, volume: sfxVolume })
  sfxRef.current = { muted: sfxMuted, volume: sfxVolume }
  const onCompleteRef = useRef(onComplete)
  onCompleteRef.current = onComplete

  const style = stinger?.style || 'diagonal-wipe'
  const speed = stinger?.speed
  const stingerKey = stinger?.key ?? stinger?.ephemeralId ?? stinger?.nonce
  const liveStinger = Boolean(stinger)
  const palette = PALETTES[stinger?.accent] || PALETTES.cobalt
  const replay = style === 'replay-wipe'
  const isDiagonal = style === 'diagonal-wipe'
  const isSlam = style === 'kinetic-slam'
  const isPeak = style === 'peak-reveal'
  const isFade = style === 'fade'
  const isSplit = style === 'center-split'
  const isShutter = style === 'vertical-shutter' || style === 'shutter-split'

  useLayoutEffect(() => {
    if (!liveStinger) return

    const ctx = gsap.context(() => {
      const { coverMs, cutMs, revealMs, totalMs } = resolveStingerTiming(style, speed)
      const cover = coverMs / 1000
      const cut = cutMs / 1000
      const reveal = revealMs / 1000
      const total = totalMs / 1000
      const reducedMotion =
        respectReducedMotion && window.matchMedia('(prefers-reduced-motion: reduce)').matches

      const select = gsap.utils.selector(root)
      const timeline = gsap
        .timeline({
          onComplete: () => {
            onCompleteRef.current?.()
          }
        })
        .addLabel('cover', cover)
        .addLabel('cut', cut)
        .addLabel('reveal', reveal)
        .addLabel('end', total)

      const primaryBlade = select('[data-stinger-blade][data-layer="primary"]')
      const accentBlade = select('[data-stinger-blade][data-layer="accent"]')
      const paperBlade = select('[data-stinger-blade][data-layer="paper"]')
      const headlineLine = select('[data-headline-line]')
      const photoPush = select('[data-photo-push]')
      const topRow = select('[data-editorial-top]')
      const metaRow = select('[data-editorial-meta]')
      const bottomRow = select('[data-editorial-bottom]')
      const ruleEl = select('[data-editorial-rule]')

      if (reducedMotion) {
        gsap.set(select('[data-stinger-blade]'), { visibility: 'hidden' })
        gsap.set(primaryBlade, { visibility: 'visible', opacity: 0 })
        timeline
          .to(primaryBlade, { opacity: 1, duration: Math.max(0.14, cover), ease: 'power2.out' }, 0)
          .to(primaryBlade, { opacity: 0, duration: Math.max(0.18, total - reveal), ease: 'power2.in' }, reveal)
      } else if (isDiagonal || replay) {
        const dir = replay ? -1 : 1
        const skew = replay ? 12 : -12
        // Leading solid accent & paper matte wipes
        gsap.set(accentBlade, { xPercent: -120 * dir, skewX: skew, force3D: true })
        gsap.set(paperBlade, { xPercent: -120 * dir, skewX: skew, force3D: true })
        gsap.set(primaryBlade, { xPercent: -104 * dir, force3D: true })

        timeline
          .to(accentBlade, { xPercent: 0, duration: cover * 0.85, ease: 'expo.out' }, 0)
          .to(paperBlade, { xPercent: 0, duration: cover * 0.88, ease: 'expo.out' }, cover * 0.1)
          .to(primaryBlade, { xPercent: 0, duration: cover * 0.84, ease: 'expo.out' }, cover * 0.16)
          .to(primaryBlade, { xPercent: 105 * dir, duration: Math.max(0.18, total - reveal), ease: 'expo.inOut' }, reveal)
          .to(paperBlade, { xPercent: 120 * dir, duration: Math.max(0.18, (total - reveal) * 0.92), ease: 'expo.inOut' }, reveal + 0.03)
          .to(accentBlade, { xPercent: 120 * dir, duration: Math.max(0.18, (total - reveal) * 0.88), ease: 'expo.inOut' }, reveal + 0.06)
      } else if (isSlam) {
        gsap.set(accentBlade, { yPercent: -104, force3D: true })
        gsap.set(primaryBlade, { yPercent: -104, force3D: true })

        timeline
          .to(accentBlade, { yPercent: 0, duration: cover * 0.85, ease: 'power4.in' }, 0)
          .to(primaryBlade, { yPercent: 0, duration: cover * 0.88, ease: 'power4.in' }, cover * 0.12)
          .to(primaryBlade, { y: 3, duration: 0.04, ease: 'power1.out' }, cover)
          .to(primaryBlade, { y: 0, duration: 0.06, ease: 'power2.out' }, cover + 0.04)
          .to(primaryBlade, { yPercent: 105, duration: Math.max(0.18, total - reveal), ease: 'expo.inOut' }, reveal)
          .to(accentBlade, { yPercent: 105, duration: Math.max(0.18, (total - reveal) * 0.9), ease: 'expo.inOut' }, reveal + 0.05)
      } else if (isPeak) {
        gsap.set(accentBlade, { yPercent: 106, force3D: true })
        gsap.set(primaryBlade, { yPercent: 106, force3D: true })

        timeline
          .to(accentBlade, { yPercent: -36, duration: cover * 0.88, ease: 'expo.out' }, 0)
          .to(primaryBlade, { yPercent: -36, duration: cover * 0.86, ease: 'expo.out' }, cover * 0.14)
          .to(primaryBlade, { yPercent: -116, duration: Math.max(0.18, total - reveal), ease: 'expo.inOut' }, reveal)
          .to(accentBlade, { yPercent: -116, duration: Math.max(0.18, (total - reveal) * 0.9), ease: 'expo.inOut' }, reveal + 0.05)
      } else if (isFade) {
        gsap.set(primaryBlade, { opacity: 0, force3D: true })
        timeline
          .to(primaryBlade, { opacity: 1, duration: Math.max(0.18, cover), ease: 'power2.out' }, 0)
          .to(primaryBlade, { opacity: 0, duration: Math.max(0.22, total - reveal), ease: 'power2.inOut' }, reveal)
      } else if (isSplit) {
        const leftDoor = select('[data-stinger-blade][data-side="left"]')
        const rightDoor = select('[data-stinger-blade][data-side="right"]')
        const seam = select('[data-center-seam]')
        gsap.set(leftDoor, { xPercent: -54, force3D: true })
        gsap.set(rightDoor, { xPercent: 54, force3D: true })
        gsap.set(primaryBlade, { opacity: 0 })

        timeline
          .to(leftDoor, { xPercent: 0, duration: cover * 0.9, ease: 'power4.in' }, 0)
          .to(rightDoor, { xPercent: 0, duration: cover * 0.9, ease: 'power4.in' }, 0)
          .fromTo(seam, { opacity: 1, scaleY: 1 }, { opacity: 0, duration: 0.18, ease: 'power2.out' }, cover * 0.92)
          .set(primaryBlade, { opacity: 1 }, cover * 0.94)
          .to(primaryBlade, { opacity: 0, duration: 0.12, ease: 'power2.in' }, reveal - 0.04)
          .to(leftDoor, { xPercent: -54, duration: Math.max(0.18, total - reveal), ease: 'expo.inOut' }, reveal)
          .to(rightDoor, { xPercent: 54, duration: Math.max(0.18, total - reveal), ease: 'expo.inOut' }, reveal)
      } else if (isShutter) {
        const slats = select('[data-stinger-blade][data-layer="shutter"]')
        const mid = Math.floor(slats.length / 2)
        slats.forEach((slat, index) => {
          const fromY = index % 2 === 0 ? -104 : 104
          const dist = Math.abs(index - mid)
          const slatStart = (index / Math.max(1, slats.length - 1)) * (cover * 0.24)
          const slatLeave = reveal + ((mid - dist) / Math.max(1, mid)) * ((total - reveal) * 0.2)
          gsap.set(slat, { yPercent: fromY, force3D: true })
          timeline
            .to(slat, { yPercent: 0, duration: Math.max(0.14, cover - slatStart), ease: 'expo.out' }, slatStart)
            .to(slat, { yPercent: -fromY, duration: Math.max(0.18, total - slatLeave), ease: 'expo.inOut' }, slatLeave)
        })
        gsap.set(primaryBlade, { opacity: 0 })
        timeline
          .to(primaryBlade, { opacity: 1, duration: 0.1, ease: 'power1.out' }, cover * 0.85)
          .to(primaryBlade, { opacity: 0, duration: 0.12, ease: 'power1.in' }, reveal - 0.04)
      }

      // Swiss Baseline Typography & Photo Push Choreography (no ghost echo, no glow)
      if (!reducedMotion) {
        const textStart = isSplit || isShutter ? cover * 0.9 : cover * 0.28
        const textBuild = Math.max(0.18, (cut - textStart) * 0.95)
        timeline
          .fromTo(
            headlineLine,
            { yPercent: 110 },
            { yPercent: 0, duration: textBuild, ease: 'expo.out', force3D: true },
            textStart
          )
          .fromTo(
            [topRow, metaRow, ruleEl, bottomRow],
            { opacity: 0, y: 12 },
            { opacity: 1, y: 0, duration: Math.min(0.22, textBuild), stagger: 0.03, ease: 'power3.out' },
            textStart
          )
          .fromTo(
            photoPush,
            { scale: 1.06 },
            { scale: 1, duration: Math.max(0.4, total - textStart), ease: 'power2.out', force3D: true },
            textStart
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
  }, [isDiagonal, isFade, isPeak, isShutter, isSlam, isSplit, liveStinger, replay, respectReducedMotion, speed, stingerKey, style])

  if (!stinger) return null

  return (
    <div ref={root} aria-hidden="true" className="pointer-events-none invisible fixed inset-0 z-50 overflow-hidden">
      {/* Directional & Slam leading matte wipe plates */}
      {(isDiagonal || replay) && (
        <>
          <div
            data-stinger-blade
            data-layer="accent"
            className="absolute -inset-x-[22%] -inset-y-[6%] will-change-transform"
            style={{ backgroundColor: palette.accent }}
          />
          <div
            data-stinger-blade
            data-layer="paper"
            className="absolute -inset-x-[22%] -inset-y-[6%] will-change-transform"
            style={{ backgroundColor: palette.paper }}
          />
        </>
      )}

      {isSlam && (
        <div
          data-stinger-blade
          data-layer="accent"
          className="absolute inset-0 will-change-transform"
          style={{ backgroundColor: palette.accent }}
        />
      )}

      {isPeak && (
        <div
          data-stinger-blade
          data-layer="accent"
          className="absolute -inset-x-[10%] top-0 h-[165%] will-change-transform"
          style={{ clipPath: PEAK_MASK, backgroundColor: palette.accent }}
        />
      )}

      {isSplit && (
        <>
          <div
            data-stinger-blade
            data-layer="split"
            data-side="left"
            className="absolute inset-0 will-change-transform"
            style={{ clipPath: SHUTTER_MASKS.horizontal[0], backgroundColor: palette.surface }}
          >
            <div className="absolute inset-y-0 right-[49.8%] w-1.5" style={{ backgroundColor: palette.accent }} />
          </div>
          <div
            data-stinger-blade
            data-layer="split"
            data-side="right"
            className="absolute inset-0 will-change-transform"
            style={{ clipPath: SHUTTER_MASKS.horizontal[1], backgroundColor: palette.surface }}
          >
            <div className="absolute inset-y-0 left-[49.8%] w-1.5" style={{ backgroundColor: palette.paper }} />
          </div>
          <div
            data-center-seam
            className="pointer-events-none absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-white opacity-0"
          />
        </>
      )}

      {isShutter &&
        SHUTTER_MASKS.vertical.map((mask, index) => (
          <div
            key={index}
            data-stinger-blade
            data-layer="shutter"
            className="absolute inset-0 will-change-transform"
            style={{
              clipPath: mask,
              backgroundColor: index % 2 === 0 ? palette.surface : palette.ink
            }}
          >
            <div
              className="absolute inset-x-0 top-0 h-1.5"
              style={{ backgroundColor: index % 2 === 0 ? palette.accent : palette.paper }}
            />
          </div>
        ))}

      {/* Primary Editorial Stage */}
      <div
        data-stinger-blade
        data-layer="primary"
        className={
          isPeak
            ? 'absolute -inset-x-[10%] top-0 h-[165%] overflow-hidden will-change-transform'
            : 'absolute inset-0 overflow-hidden will-change-transform'
        }
        style={isPeak ? { clipPath: PEAK_MASK } : undefined}
      >
        <EditorialStage
          stinger={stinger}
          branding={branding}
          palette={palette}
          replay={replay}
          className={isPeak ? 'absolute inset-x-[8.333%] top-[36%] h-[60.6%]' : 'absolute inset-0'}
        />
      </div>
    </div>
  )
}

export default BroadcastStingerOverlay
