import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { MapPin } from 'lucide-react'
import './BroadcastOpeningSlate.css'

const THEMES = {
  'cobalt-rush': {
    surface: '#08173B',
    ink: '#FFFFFF',
    muted: '#94A3B8',
    accent: '#DC1C2E',
    accentInk: '#FFFFFF',
    paper: '#F4F5F7',
    rule: 'rgba(255, 255, 255, 0.18)',
    track: 'rgba(255, 255, 255, 0.14)',
    chipBg: 'rgba(255, 255, 255, 0.06)',
    chipBorder: 'rgba(255, 255, 255, 0.16)'
  },
  'championship-gold': {
    surface: '#111214',
    ink: '#FFFFFF',
    muted: '#A1A1AA',
    accent: '#EAB308',
    accentInk: '#090D16',
    paper: '#F4F5F7',
    rule: 'rgba(255, 255, 255, 0.18)',
    track: 'rgba(255, 255, 255, 0.14)',
    chipBg: 'rgba(255, 255, 255, 0.06)',
    chipBorder: 'rgba(255, 255, 255, 0.16)'
  },
  'midnight-neon': {
    surface: '#081C18',
    ink: '#FFFFFF',
    muted: '#94A3B8',
    accent: '#10B981',
    accentInk: '#06120F',
    paper: '#F4F5F7',
    rule: 'rgba(255, 255, 255, 0.18)',
    track: 'rgba(255, 255, 255, 0.14)',
    chipBg: 'rgba(255, 255, 255, 0.06)',
    chipBorder: 'rgba(255, 255, 255, 0.16)'
  },
  'clean-studio': {
    surface: '#F2F4F7',
    ink: '#0F172A',
    muted: '#475569',
    accent: '#DC1C2E',
    accentInk: '#FFFFFF',
    paper: '#0F172A',
    rule: 'rgba(15, 23, 42, 0.16)',
    track: 'rgba(15, 23, 42, 0.12)',
    chipBg: 'rgba(15, 23, 42, 0.05)',
    chipBorder: 'rgba(15, 23, 42, 0.14)'
  }
}

export const OPENING_PHOTOS = ['/hero-landing.jpg', '/hero-livescore.jpg', '/hero-carabiner.jpg']
export const OPENING_LOOP_SECONDS = 16

function getTitleSizeClass(text = '') {
  const len = String(text).trim().length
  if (len > 34) return 'ob-title--long'
  if (len > 18) return 'ob-title--medium'
  return ''
}

function EditorialBeat({ as: Heading, beat, tag, label, title, detail, ctaBadge }) {
  const safeTitle = String(title || '').trim() || 'SOLO RAYA 2026'
  return (
    <div className={`ob-beat ob-beat--${beat}`} data-beat={beat}>
      <div className="ob-meta-row bc-data" data-ob-meta>
        <span className="ob-tag">{tag}</span>
        {label && <span className="ob-kicker">{label}</span>}
      </div>
      <div className="ob-mask">
        <Heading className={`ob-title bc-display ${getTitleSizeClass(safeTitle)}`} data-ob-line>
          {safeTitle}
        </Heading>
      </div>
      <div className="ob-rule" data-ob-rule aria-hidden="true" />
      {detail && (
        <p className="ob-detail bc-data" data-ob-meta>
          {detail}
        </p>
      )}
      {ctaBadge && (
        <div className="ob-cta-wrap" data-ob-meta>
          <span className="ob-cta bc-data">{ctaBadge}</span>
        </div>
      )}
    </div>
  )
}

export function BroadcastOpeningSlate({ intro, branding, sponsors = [] }) {
  const root = useRef(null)
  const theme = THEMES[intro?.theme] || THEMES['cobalt-rush']
  const headline = intro?.headline?.trim() || 'SOLO RAYA 2026'
  const logos =
    intro?.showLogos === false
      ? []
      : (branding?.headerLogos?.length ? branding.headerLogos : ['/logo.jpeg']).slice(0, 4)
  const activeSponsors = intro?.showSponsors === false ? [] : sponsors.filter((sponsor) => sponsor.is_active).slice(0, 6)
  const orgName = branding?.organizationName || 'FPTI KARANGANYAR'
  const channelName = branding?.channelName || 'OFFICIAL BROADCAST'

  useLayoutEffect(() => {
    const media = gsap.matchMedia(root.current)

    media.add('(prefers-reduced-motion: no-preference)', () => {
      const select = gsap.utils.selector(root)
      const photos = select('[data-ob-photo]')
      const wipeAccent = select('[data-ob-wipe-accent]')
      const wipePaper = select('[data-ob-wipe-paper]')
      const progressBar = select('[data-ob-progress]')
      const steps = select('[data-ob-step]')

      const timeline = gsap.timeline({ repeat: -1 })

      const setStepActive = (activeIdx, at) => {
        steps.forEach((el, idx) => {
          timeline.set(el, { attr: { 'data-active': idx === activeIdx ? 'true' : 'false' } }, at)
        })
      }

      const wipePhoto = (fromIdx, toIdx, at) => {
        timeline
          .set([wipeAccent, wipePaper], { xPercent: -115, skewX: -12, visibility: 'visible' }, at)
          .to(wipeAccent, { xPercent: 0, duration: 0.26, ease: 'expo.in', force3D: true }, at)
          .to(wipePaper, { xPercent: 0, duration: 0.24, ease: 'expo.in', force3D: true }, at + 0.04)
          .set(photos[fromIdx], { autoAlpha: 0 }, at + 0.28)
          .set(photos[toIdx], { autoAlpha: 1 }, at + 0.28)
          .to(wipePaper, { xPercent: 118, duration: 0.26, ease: 'expo.out', force3D: true }, at + 0.3)
          .to(wipeAccent, { xPercent: 118, duration: 0.27, ease: 'expo.out', force3D: true }, at + 0.33)
          .set([wipeAccent, wipePaper], { visibility: 'hidden' }, at + 0.62)
      }

      const playBeat = (name, stepIdx, start, end) => {
        const [beat] = select(`[data-beat="${name}"]`)
        if (!beat) return
        const line = beat.querySelector('[data-ob-line]')
        const rule = beat.querySelector('[data-ob-rule]')
        const metas = beat.querySelectorAll('[data-ob-meta]')

        setStepActive(stepIdx, start)
        timeline.set(beat, { autoAlpha: 1, yPercent: 0 }, start)
        if (line) {
          timeline.fromTo(
            line,
            { yPercent: 112 },
            { yPercent: 0, duration: 0.56, ease: 'expo.out', force3D: true, immediateRender: false },
            start
          )
        }
        if (metas.length > 0) {
          timeline.fromTo(
            metas,
            { y: 12, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.36, stagger: 0.06, ease: 'power3.out', immediateRender: false },
            start + 0.06
          )
        }
        if (rule) {
          timeline.fromTo(
            rule,
            { scaleX: 0 },
            { scaleX: 1, duration: 0.44, ease: 'power3.out', immediateRender: false },
            start + 0.08
          )
        }
        timeline
          .to(beat, { yPercent: -16, autoAlpha: 0, duration: 0.3, ease: 'power2.in' }, end)
          .set(beat, { yPercent: 0 }, end + 0.31)
      }

      gsap.set(select('[data-beat]'), { autoAlpha: 0, yPercent: 0 })
      gsap.set(photos, { autoAlpha: 0, scale: 1 })
      gsap.set(photos[0], { autoAlpha: 1 })
      gsap.set([wipeAccent, wipePaper], { xPercent: -115, skewX: -12, visibility: 'hidden' })

      // Linear 16s master progress bar
      timeline.fromTo(progressBar, { scaleX: 0 }, { scaleX: 1, duration: OPENING_LOOP_SECONDS, ease: 'none' }, 0)

      // Act 1 (0.2s -> 4.9s): Opening Championship Identity + Photo 0
      timeline.fromTo(photos[0], { scale: 1.07 }, { scale: 1.01, duration: 5.2, ease: 'none', force3D: true }, 0)
      playBeat('title', 0, 0.22, 4.88)

      // Transition Act 1 -> Act 2 (4.95s -> 5.55s)
      wipePhoto(0, 1, 4.95)
      timeline.fromTo(photos[1], { scale: 1.0 }, { scale: 1.06, duration: 5.3, ease: 'none', force3D: true }, 5.15)
      playBeat('spotlight', 1, 5.28, 9.95)

      // Transition Act 2 -> Act 3 (10.0s -> 10.6s)
      wipePhoto(1, 2, 10.0)
      timeline.fromTo(photos[2], { scale: 1.08 }, { scale: 1.01, duration: 5.6, ease: 'none', force3D: true }, 10.2)
      playBeat('close', 2, 10.32, 15.25)

      // Transition Act 3 -> Act 1 (15.35s -> 15.97s) for seamless loop
      wipePhoto(2, 0, 15.35)
    })

    media.add('(prefers-reduced-motion: reduce)', () => {
      const select = gsap.utils.selector(root)
      gsap.set(select('[data-beat]'), { autoAlpha: 0 })
      gsap.set(select('[data-beat="title"]'), { autoAlpha: 1, yPercent: 0 })
      gsap.set(select('[data-ob-photo]'), { autoAlpha: 0, scale: 1 })
      gsap.set(select('[data-ob-photo="0"]'), { autoAlpha: 1 })
      gsap.set(select('[data-ob-step="0"]'), { attr: { 'data-active': 'true' } })
    })

    return () => media.revert()
  }, [intro?.theme, headline])

  return (
    <div
      ref={root}
      className="ob-slate"
      style={{
        '--ob-surface': theme.surface,
        '--ob-ink': theme.ink,
        '--ob-muted': theme.muted,
        '--ob-accent': theme.accent,
        '--ob-accent-ink': theme.accentInk,
        '--ob-paper': theme.paper,
        '--ob-rule': theme.rule,
        '--ob-track': theme.track,
        '--ob-chip-bg': theme.chipBg,
        '--ob-chip-border': theme.chipBorder
      }}
    >
      {/* Right Asymmetric Diagonal Photo Stage (45% width) */}
      <div className="ob-media" aria-hidden="true">
        <div className="ob-media__accent" />
        <div className="ob-media__paper" />
        <div className="ob-media__viewport">
          {OPENING_PHOTOS.map((fallback, index) => (
            <img
              key={fallback}
              data-ob-photo={index}
              className={`ob-photo ob-photo--${index}`}
              src={intro?.photos?.[index] || fallback}
              alt=""
              decoding="async"
              onError={({ currentTarget }) => {
                if (currentTarget.getAttribute('src') !== fallback) currentTarget.src = fallback
              }}
            />
          ))}
          <div className="ob-media__tint" />
          <div className="ob-media__seam" />
          <div data-ob-wipe-accent className="ob-wipe ob-wipe--accent" />
          <div data-ob-wipe-paper className="ob-wipe ob-wipe--paper" />
        </div>
      </div>

      {/* Left Swiss-Editorial Stage (58.5% width) */}
      <div className="ob-stage">
        <header className="ob-header">
          <div className="ob-brand">
            {logos.length > 0 && (
              <div className="ob-logos">
                {logos.map((logo, index) => (
                  <div key={`${index}-${logo}`} className="ob-logo-box">
                    <img src={logo} alt={`Logo acara ${index + 1}`} />
                  </div>
                ))}
              </div>
            )}
            {logos.length > 0 && <div className="ob-brand__sep" aria-hidden="true" />}
            <div className="ob-brand__meta bc-data">
              <div className="ob-brand__org">{orgName}</div>
              <div className="ob-brand__ch">{channelName}</div>
            </div>
          </div>

          {intro?.dateLabel && (
            <div className="ob-live-pill bc-data">
              <span className="ob-live-pill__mark" aria-hidden="true" />
              <span>{intro.dateLabel}</span>
            </div>
          )}
        </header>

        <div className="ob-story">
          <EditorialBeat
            as="h1"
            beat="title"
            tag="01"
            label={intro?.eyebrow || 'SIRKUIT PANJAT TEBING'}
            title={headline}
            detail={intro?.subheadline}
          />
          <EditorialBeat
            as="h2"
            beat="spotlight"
            tag="02"
            label={intro?.spotlightLabel ?? 'KATEGORI PERTANDINGAN'}
            title={intro?.spotlightTitle ?? 'SPEED & BOULDER'}
            detail={intro?.spotlightSubtitle ?? 'Kualifikasi hingga babak final'}
          />
          <EditorialBeat
            as="h2"
            beat="close"
            tag="03"
            label={intro?.dateLabel || 'OFFICIAL BROADCAST'}
            title={headline}
            ctaBadge={intro?.ctaBadge || 'PERTANDINGAN SEGERA DIMULAI'}
          />
        </div>

        <footer className="ob-footer">
          <div className="ob-timeline" aria-hidden="true">
            <div className="ob-chapters bc-data">
              {['01', '02', '03'].map((num, idx) => (
                <span key={num} data-ob-step={idx} data-active={idx === 0 ? 'true' : 'false'} className="ob-chapter">
                  {num}
                </span>
              ))}
            </div>
            <div className="ob-progress-track">
              <div data-ob-progress className="ob-progress-bar" />
            </div>
          </div>

          <div className="ob-footer__row">
            {intro?.venue ? (
              <p className="ob-venue bc-data">
                <MapPin aria-hidden="true" />
                <span>{intro.venue}</span>
              </p>
            ) : (
              <span />
            )}

            {activeSponsors.length > 0 && (
              <div className="ob-sponsors" aria-label="Sponsor">
                {activeSponsors.map((sponsor) => (
                  <div key={sponsor.id} className="ob-sponsor-box">
                    <img src={sponsor.logo_url} alt={sponsor.name} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </footer>
      </div>
    </div>
  )
}

export default BroadcastOpeningSlate
