import { useLayoutEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import gsap from 'gsap'
import { MapPin } from 'lucide-react'
import { DUR, EASE } from '../../lib/broadcastMotion'
import { BroadcastSponsorGlass } from './BroadcastSponsorSuite'
import './BroadcastOpeningSlate.css'

const THEMES = {
  'cobalt-rush': { base: '#0b101e', text: '#fff', accent: '#fbc333', detail: '#e0e5f1', ribbon: '#d92330' },
  'championship-gold': { base: '#1d1210', text: '#fff9ed', accent: '#ffd36a', detail: '#f3ddd0', ribbon: '#a83b28' },
  'midnight-neon': { base: '#071b22', text: '#f4ffff', accent: '#70ebeb', detail: '#d2edf0', ribbon: '#067581' },
  'clean-studio': { base: '#edf1fa', text: '#111b34', accent: '#20469c', detail: '#233552', ribbon: '#21489d' }
}

function SummitContours() {
  return (
    <svg className="opening-slate__contours" viewBox="0 0 1100 850" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none">
        <path pathLength="1" d="M-35 737 234 491 365 535 622 229 763 389 859 331 1124 562" />
        <path pathLength="1" d="M71 762 244 610 359 658 622 310 757 459 855 407 1086 610" />
        <path pathLength="1" d="M249 735 352 777 636 399 756 532 852 478 1036 643" />
        <path pathLength="1" d="M423 753 632 480 748 603 843 551 990 674" />
        <path pathLength="1" d="M705 192c28-43 80-53 132-30s69 71 31 97-93 19-135-2-46-37-28-65Z" />
        <path pathLength="1" d="M736 201c19-22 59-28 86-15s38 39 15 53-58 9-83-2-28-22-18-36Z" />
      </g>
      <g className="opening-slate__bolts">
        <circle cx="234" cy="491" r="4" />
        <circle cx="622" cy="229" r="6" />
        <circle cx="859" cy="331" r="4" />
      </g>
    </svg>
  )
}

function OpeningTitleLine({ text, year = false }) {
  return (
    <span className={`opening-slate__title-line${year ? ' opening-slate__year' : ''}`}>
      <span className="opening-slate__title-face" data-opening-title>
        <span>{text}</span>
        <span className="opening-slate__title-sheen" aria-hidden="true">{text}</span>
      </span>
    </span>
  )
}

export function BroadcastOpeningSlate({ intro, branding, sponsors = [] }) {
  const root = useRef(null)
  const theme = THEMES[intro?.theme] || THEMES['cobalt-rush']
  const activeSponsors = intro?.showSponsors === false ? [] : (sponsors || []).filter(sponsor => sponsor.is_active)
  const logos = intro?.showLogos === false ? [] : (branding?.headerLogos?.length ? branding.headerLogos : ['/logo.jpeg']).slice(0, 4)
  const headline = intro?.headline?.trim() || 'SOLO RAYA 2026'
  const [, title, year] = headline.match(/^(.+?)\s+(\d{4})$/u) || []
  const titleText = title || headline
  const dateLabel = intro?.dateLabel?.trim()
  const isLiveLabel = /^live streaming(?: resmi)?$/i.test(dateLabel || '')

  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined

    const ctx = gsap.context(() => {
      const select = gsap.utils.selector(root)
      const contours = select('.opening-slate__contours path')
      gsap.set(contours, { strokeDasharray: '1 1' })

      gsap.timeline({ defaults: { ease: 'power3.out', force3D: true } })
        .from(select('.opening-slate__photo'), { scale: 1.04, x: 12, duration: 3.4, ease: 'power2.out' }, 0)
        .from(select('.opening-slate__grid'), { opacity: 0, x: 34, y: 18, duration: 1.28 }, 0)
        .fromTo(contours, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.2, stagger: 0.075, ease: 'power2.out' }, 0)
        .from(select('.opening-slate__bolts'), { opacity: 0, duration: 0.5 }, 0.63)
        .from(select('.opening-slate__ribbon'), { scaleX: 0, duration: 0.78 }, 0)
        .from(select('[data-opening-header]'), { opacity: 0, y: -20, duration: 0.43 }, 0.15)
        .from(select('[data-opening-eyebrow]'), { clipPath: 'inset(0 100% 0 0)', letterSpacing: '0.22em', duration: 0.52 }, 0.28)
        .from(select('[data-opening-title]'), { yPercent: 108, scale: 1.035, duration: 0.64, stagger: 0.052, ease: 'expo.out' }, 0.42)
        .fromTo(select('.opening-slate__title-sheen'), { backgroundPosition: '100% 0', opacity: 0.85 }, {
          backgroundPosition: '0% 0', duration: 0.94, ease: 'power2.inOut'
        }, 0.56)
        .to(select('.opening-slate__title-sheen'), { opacity: 0, duration: 0.18 }, 1.32)
        .from(select('[data-opening-detail]'), { opacity: 0, y: 16, duration: 0.48, stagger: 0.06 }, 0.62)

      gsap.timeline({ repeat: -1, yoyo: true, defaults: { duration: 5.6, ease: 'sine.inOut', force3D: true } })
        .to(select('.opening-slate__beam'), { xPercent: 18, yPercent: -7, opacity: 0.35 }, 0)
        .to(select('.opening-slate__glow'), { scale: 1.13, opacity: 0.68 }, 0)
    }, root)

    return () => ctx.revert()
  }, [])

  return (
    <motion.div
      ref={root}
      exit={{ opacity: 0 }}
      transition={{ duration: DUR.plate, ease: EASE.out }}
      className="opening-slate fixed inset-0 z-30"
      style={{
        '--opening-base': theme.base,
        '--opening-text': theme.text,
        '--opening-accent': theme.accent,
        '--opening-detail': theme.detail,
        '--opening-ribbon': theme.ribbon
      }}
    >
      <img className="opening-slate__photo" src="/hero-landing.jpg" alt="" />
      <div className="opening-slate__shade" aria-hidden="true" />
      <div className="opening-slate__grid" aria-hidden="true" />
      <div className="opening-slate__glow" aria-hidden="true" />
      <div className="opening-slate__beam" aria-hidden="true" />
      <SummitContours />
      <div className="opening-slate__ribbon" aria-hidden="true" />

      <div className="opening-slate__safe broadcast-safe">
        <header className="opening-slate__header" data-opening-header>
          <div className="opening-slate__logos">
            {logos.map((logo, index) => (
              <span key={`${logo}-${index}`}>
                <img src={logo} alt={`Logo acara ${index + 1}`} />
              </span>
            ))}
          </div>
          <div className="opening-slate__broadcast">
            <span className="opening-slate__live">
              <span aria-hidden="true" />
              {isLiveLabel ? dateLabel : 'LIVE STREAMING'}
            </span>
            {dateLabel && !isLiveLabel && <span className="opening-slate__date">{dateLabel}</span>}
          </div>
        </header>

        <div className="opening-slate__main">
          <p className="opening-slate__event" data-opening-eyebrow>{intro?.eyebrow || 'SIRKUIT PANJAT TEBING'}</p>
          <h1 className={`opening-slate__title ${titleText.length > 25 ? 'opening-slate__title--long' : ''}`}>
            <OpeningTitleLine text={titleText} />
            {year && <> <OpeningTitleLine text={year} year /></>}
          </h1>
          <p className="opening-slate__subtitle" data-opening-detail>{intro?.subheadline || 'GRAND FINAL — BOULDER & SPEED CHAMPIONSHIP'}</p>
        </div>

        <footer className="opening-slate__footer">
          {(intro?.venue || intro?.ctaBadge) && (
            <div className="opening-slate__meta">
              {intro.venue && <span data-opening-detail><MapPin size={22} aria-hidden="true" />{intro.venue}</span>}
              {intro.ctaBadge && <strong data-opening-detail>{intro.ctaBadge}</strong>}
            </div>
          )}
          {activeSponsors.length > 0 && <div data-opening-detail><BroadcastSponsorGlass sponsors={activeSponsors} /></div>}
        </footer>
      </div>
    </motion.div>
  )
}

export default BroadcastOpeningSlate
