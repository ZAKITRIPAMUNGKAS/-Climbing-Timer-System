import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { MapPin } from 'lucide-react'
import './BroadcastOpeningSlate.css'

const THEMES = {
  'cobalt-rush': ['#0b101e', '#fff', '#fbc333', '#d92330'],
  'championship-gold': ['#1d1210', '#fff9ed', '#ffd36a', '#a83b28'],
  'midnight-neon': ['#071b22', '#f4ffff', '#70ebeb', '#067581'],
  'clean-studio': ['#edf1fa', '#111b34', '#20469c', '#21489d']
}

export const OPENING_PHOTOS = ['/hero-landing.jpg', '/hero-livescore.jpg', '/hero-carabiner.jpg']
export const OPENING_LOOP_SECONDS = 16

function OpeningCopy({ as: Heading, beat, label, title, detail }) {
  return (
    <div className={`opening-slate__beat opening-slate__beat--${beat}`} data-beat={beat}>
      <p className="opening-slate__label" data-copy hidden={!label}>{label}</p>
      <div className="opening-slate__mask">
        <Heading className={`opening-slate__title${title.length > 42 ? ' opening-slate__title--long' : title.length > 22 ? ' opening-slate__title--medium' : ''}`} data-copy>
          {title}
        </Heading>
      </div>
      <p className="opening-slate__detail" data-copy hidden={!detail}>{detail}</p>
    </div>
  )
}

export function BroadcastOpeningSlate({ intro, branding, sponsors = [] }) {
  const root = useRef(null)
  const [base, text, accent, ribbon] = THEMES[intro?.theme] || THEMES['cobalt-rush']
  const headline = intro?.headline?.trim() || 'SOLO RAYA 2026'
  const logos = intro?.showLogos === false ? [] : (branding?.headerLogos?.length ? branding.headerLogos : ['/logo.jpeg']).slice(0, 4)
  const activeSponsors = intro?.showSponsors === false ? [] : sponsors.filter(sponsor => sponsor.is_active)

  useLayoutEffect(() => {
    const media = gsap.matchMedia(root.current)
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const select = gsap.utils.selector(root)
      const [first, second, third] = select('.opening-slate__photo')
      const [shade] = select('.opening-slate__shade')
      const [accentLine] = select('.opening-slate__route-line')
      const timeline = gsap.timeline({ repeat: -1 })
      const showBeat = (name, start, end) => {
        const [beat] = select(`[data-beat="${name}"]`)
        const copy = beat.querySelectorAll('[data-copy]')
        timeline.set(beat, { autoAlpha: 1 }, start)
          .fromTo(copy, { yPercent: 76, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.68, stagger: 0.085, ease: 'power4.out', immediateRender: false }, start)
          .to(beat, { autoAlpha: 0, yPercent: -3, duration: 0.32, ease: 'power2.in' }, end)
          .set(beat, { yPercent: 0 }, end + 0.32)
      }

      timeline.set(select('[data-beat]'), { autoAlpha: 0, yPercent: 0 }, 0)
        .set(first, { scale: 1 }, 0)
        .set([second, third], { opacity: 0, scale: 1.06, xPercent: 0 }, 0)
        .fromTo(first, { scale: 1 }, { scale: 1.075, duration: 5.5, ease: 'none' }, 0)
        .fromTo(shade, { opacity: 0.26 }, { opacity: 1, duration: 0.66, ease: 'power2.inOut' }, 0.84)
        .fromTo(accentLine, { scaleY: 0 }, { scaleY: 1, duration: 0.64, ease: 'power3.out' }, 1)
        .to(second, { opacity: 1, duration: 0.58, ease: 'power2.inOut' }, 5)
        .to(second, { scale: 1, duration: 4.7, ease: 'none' }, 5)
        .set(first, { scale: 1 }, 5.6)
        .to(third, { opacity: 1, duration: 0.62, ease: 'power2.inOut' }, 9.35)
        .to(third, { scale: 1.015, duration: 6.4, ease: 'none' }, 9.35)
        .set(second, { opacity: 0 }, 10)
        .to(third, { opacity: 0, duration: 1.05, ease: 'power2.inOut' }, OPENING_LOOP_SECONDS - 1.05)
        .to(shade, { opacity: 0.26, duration: 0.85, ease: 'power2.inOut' }, OPENING_LOOP_SECONDS - 0.85)
        .to(accentLine, { scaleY: 0, duration: 0.55, ease: 'power2.in' }, OPENING_LOOP_SECONDS - 0.55)
      showBeat('title', 1.12, 4.73)
      showBeat('spotlight', 5.33, 9.04)
      showBeat('close', 9.9, 14.98)
    })

    return () => media.revert()
  }, [])

  return (
    <div ref={root} className="opening-slate" style={{ '--opening-base': base, '--opening-text': text, '--opening-accent': accent, '--opening-ribbon': ribbon }}>
      {OPENING_PHOTOS.map((fallback, index) => (
        <img
          key={fallback}
          className="opening-slate__photo"
          src={intro?.photos?.[index] || fallback}
          alt=""
          decoding="async"
          onError={({ currentTarget }) => {
            if (currentTarget.getAttribute('src') !== fallback) currentTarget.src = fallback
          }}
        />
      ))}
      <div className="opening-slate__shade" aria-hidden="true" />
      <div className="opening-slate__frame">
        <header className="opening-slate__header">
          <div className="opening-slate__logos">
            {logos.map((logo, index) => <img key={`${index}-${logo}`} src={logo} alt={`Logo acara ${index + 1}`} />)}
          </div>
          {intro?.dateLabel && <span className="opening-slate__date">{intro.dateLabel}</span>}
        </header>
        <div className="opening-slate__story">
          <span className="opening-slate__route-line" aria-hidden="true" />
          <OpeningCopy as="h1" beat="title" label={intro?.eyebrow} title={headline} detail={intro?.subheadline} />
          <OpeningCopy as="h2" beat="spotlight" label={intro?.spotlightLabel ?? 'KATEGORI PERTANDINGAN'} title={intro?.spotlightTitle ?? 'SPEED & BOULDER'} detail={intro?.spotlightSubtitle ?? 'Kualifikasi hingga babak final'} />
          <OpeningCopy as="h2" beat="close" title={headline} detail={intro?.ctaBadge} />
        </div>
        <footer className="opening-slate__footer">
          {intro?.venue && <p><MapPin aria-hidden="true" />{intro.venue}</p>}
          {activeSponsors.length > 0 && (
            <div className="opening-slate__sponsors" aria-label="Sponsor">
              {activeSponsors.map((sponsor) => <img key={sponsor.id} src={sponsor.logo_url} alt={sponsor.name} />)}
            </div>
          )}
        </footer>
      </div>
    </div>
  )
}

export default BroadcastOpeningSlate
