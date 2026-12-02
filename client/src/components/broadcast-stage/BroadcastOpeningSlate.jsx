import { useLayoutEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import gsap from 'gsap'
import { MapPin } from 'lucide-react'
import { DUR, EASE, GSAP_EASE } from '../../lib/broadcastMotion'
import { BroadcastSponsorGlass } from './BroadcastSponsorSuite'
import './BroadcastOpeningSlate.css'

const THEMES = {
  'cobalt-rush': { base: '#0b101e', text: '#fff', accent: '#fbc333', detail: '#e0e5f1', ribbon: '#d92330' },
  'championship-gold': { base: '#1d1210', text: '#fff9ed', accent: '#ffd36a', detail: '#f3ddd0', ribbon: '#a83b28' },
  'midnight-neon': { base: '#071b22', text: '#f4ffff', accent: '#70ebeb', detail: '#d2edf0', ribbon: '#067581' },
  'clean-studio': { base: '#edf1fa', text: '#111b34', accent: '#20469c', detail: '#233552', ribbon: '#21489d' }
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

    const context = gsap.context(() => {
      const select = gsap.utils.selector(root)
      gsap.timeline({ defaults: { ease: GSAP_EASE.out } })
        .fromTo(select('.opening-slate__photo'), { scale: 1.12 }, { scale: 1, duration: 2.2, ease: 'power2.out' }, 0)
        .fromTo(select('.opening-slate__ribbon'), { scaleX: 0 }, { scaleX: 1, duration: 0.65 }, 0)
        .from(select('[data-opening-header]'), { opacity: 0, y: -16, duration: 0.5 }, 0.12)
        .from(select('[data-opening-title]'), { opacity: 0, yPercent: 45, duration: 0.72, stagger: 0.13 }, 0.24)
        .from(select('[data-opening-detail]'), { opacity: 0, y: 20, duration: 0.52, stagger: 0.1 }, 0.65)
    }, root)

    return () => context.revert()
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
          <h1 className={`opening-slate__title ${titleText.length > 25 ? 'opening-slate__title--long' : ''}`}>
            <span data-opening-title>{titleText}</span>
            {year && <> <span className="opening-slate__year" data-opening-title>{year}</span></>}
          </h1>
          <p className="opening-slate__event" data-opening-detail>{intro?.eyebrow || 'SIRKUIT PANJAT TEBING'}</p>
          <p className="opening-slate__subtitle" data-opening-detail>{intro?.subheadline || 'GRAND FINAL — BOULDER & SPEED CHAMPIONSHIP'}</p>
        </div>

        <footer className="opening-slate__footer" data-opening-detail>
          {(intro?.venue || intro?.ctaBadge) && (
            <div className="opening-slate__meta">
              {intro.venue && <span><MapPin size={22} aria-hidden="true" />{intro.venue}</span>}
              {intro.ctaBadge && <strong>{intro.ctaBadge}</strong>}
            </div>
          )}
          {activeSponsors.length > 0 && <BroadcastSponsorGlass sponsors={activeSponsors} />}
        </footer>
      </div>
    </motion.div>
  )
}

export default BroadcastOpeningSlate
