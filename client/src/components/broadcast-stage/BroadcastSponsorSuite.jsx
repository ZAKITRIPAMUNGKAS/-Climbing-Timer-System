import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { QrCode } from 'lucide-react'
import { DUR, EASE } from '../../lib/broadcastMotion'
import {
  BroadcastPlate,
  TripleSlashAccent,
  RIBBON_PALETTE,
  RIBBON_CLIPS,
  RibbonSlashes
} from './BroadcastSvgsAndChrome'

const TIERS = [
  { id: 'title', label: 'TITLE SPONSOR', pad: 'w-[136px] h-[76px]', accent: '#FFCA14', compact: 'h-12 w-20' },
  { id: 'official', label: 'OFFICIAL PARTNER', pad: 'w-[100px] h-[58px]', accent: '#0E63D9', compact: 'h-10 w-16' },
  { id: 'supporting', label: 'SUPPORTED BY', pad: 'w-[76px] h-[44px]', accent: '#FFFFFF', compact: 'h-8 w-14' }
]
const COLUMNS = { 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4' }
const TICKER_FALLBACK = 'SIRKUIT PANJAT TEBING SOLO RAYA 2026'
const CROSSFADE = { initial: { opacity: 0, y: 4 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -4 } }
const BOARD_MOTION = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } }
}
const TILE_MOTION = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: { duration: DUR.card, ease: EASE.out } }
}

function tierOf(sponsor) {
  return TIERS.find(({ id }) => id === sponsor.tier) || TIERS[2]
}

function groupTiers(sponsors) {
  return TIERS.map((tier) => ({
    ...tier,
    sponsors: sponsors.filter((sponsor) => tierOf(sponsor) === tier)
  })).filter((tier) => tier.sponsors.length)
}

function LogoPad({ sponsor, size }) {
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden bg-white p-1.5 ${size}`}>
      {sponsor.logo_url
        ? <img src={sponsor.logo_url} alt="" className="h-full w-full object-contain" />
        : <span aria-hidden="true" className="bc-data text-sm font-black text-[#08173B]">{sponsor.name?.slice(0, 2)}</span>}
    </span>
  )
}

export function BroadcastSponsorGlass({ sponsors, dark = true }) {
  if (!sponsors.length) return null

  return (
    <div
      className={`border px-5 py-3.5 text-center ${
        dark ? 'border-white/15 bg-[#090D16] text-white' : 'border-[#08173B]/15 bg-white text-[#08173B]'
      }`}
    >
      <div data-sponsor-beat className="mb-3 bc-data text-xs font-bold uppercase tracking-[0.2em] text-[#94A3B8]">
        OFFICIAL SPONSORS &amp; PARTNERS
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        {groupTiers(sponsors).flatMap((tier) => tier.sponsors.map((sponsor) => (
          <div
            key={sponsor.id}
            data-sponsor-beat
            className="flex min-w-0 items-center gap-2.5 border border-white/15 bg-[#08173B] text-white px-3 py-1.5"
          >
            <LogoPad sponsor={sponsor} size={tier.compact} />
            <span className="max-w-48 truncate bc-data text-xs font-bold uppercase tracking-[0.1em]">{sponsor.name}</span>
          </div>
        )))}
      </div>
    </div>
  )
}

function QrNote({ note }) {
  if (!note) return null
  return <span className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold"><QrCode size={16} aria-hidden="true" />{note}</span>
}

export function GeneratedSponsorBoard({ showcase, sponsors = [], branding, hasTicker = false }) {
  const active = (sponsors || []).filter((sponsor) => sponsor.is_active)
  const mode = showcase?.mode || 'slate'
  const dark = showcase?.accent === 'dark'
  const [index, setIndex] = useState(0)
  const rotateMs = Math.max(3, Number(showcase?.rotateSeconds) || 8) * 1000
  const autoCycle = showcase?.autoCycle !== false
  const bottom = hasTicker ? 'bottom-[102px] broadcast-stage-with-ticker' : 'broadcast-bottom'
  const heading = showcase?.heading
  const note = showcase?.showQrNote

  useEffect(() => {
    if (mode !== 'partner-loop' || active.length <= 1 || !autoCycle) return
    const timer = setInterval(() => setIndex((current) => (current + 1) % active.length), rotateMs)
    return () => clearInterval(timer)
  }, [mode, active.length, rotateMs, autoCycle])

  if (mode === 'strip') {
    return (
      <motion.div
        key="sponsor-strip"
        initial={{ y: 36, clipPath: 'inset(0 100% 0 0)', opacity: 0 }}
        animate={{ y: 0, clipPath: 'inset(0 0% 0 0)', opacity: 1 }}
        exit={{ y: 28, clipPath: 'inset(0 100% 0 0)', opacity: 0 }}
        transition={{ duration: 0.44, ease: EASE.out }}
        className={`fixed broadcast-left broadcast-right z-20 ${bottom}`}
        style={{ filter: 'drop-shadow(0 8px 18px rgba(0,0,0,0.45))' }}
      >
        <div className="flex items-stretch min-h-[64px]">
          <div
            className="flex shrink-0 items-center pl-6 pr-8 text-white"
            style={{ background: RIBBON_PALETTE.cobaltGrad, clipPath: RIBBON_CLIPS.slantBoth }}
          >
            <span className="bc-display text-sm font-black italic uppercase tracking-[0.14em]">
              {heading || 'OFFICIAL SPONSORS'}
            </span>
          </div>

          <div
            className="-ml-2.5 flex flex-1 min-w-0 items-center justify-between gap-4 pl-7 pr-6 text-white"
            style={{
              background: RIBBON_PALETTE.gunmetalGrad,
              clipPath: RIBBON_CLIPS.slantBoth,
              boxShadow: 'inset 0 -3px 0 #FFCA14'
            }}
          >
            <div className="relative flex min-w-0 flex-1 items-center gap-3 overflow-hidden">
              {active.length ? active.slice(0, 6).map((sponsor) => (
                <div
                  key={sponsor.id}
                  className="flex min-w-0 items-center gap-2 bg-white/10 border border-white/15 px-2.5 py-1"
                >
                  <LogoPad sponsor={sponsor} size="h-8 w-12" />
                  <span className="truncate bc-data text-xs font-bold uppercase tracking-wider text-white">{sponsor.name}</span>
                </div>
              )) : (
                <span className="truncate bc-data text-sm font-bold text-[#CBD5E1]">
                  {showcase?.subheading || branding?.eventSubtitle || TICKER_FALLBACK}
                </span>
              )}
            </div>
            <div className="flex items-center gap-4 flex-shrink-0">
              <QrNote note={note} />
              <RibbonSlashes count={3} color="#FFCA14" animate delay={0.25} className="h-7" />
            </div>
          </div>
        </div>
      </motion.div>
    )
  }

  if (mode === 'partner-loop') {
    const current = active[index % active.length]
    return (
      <motion.div
        key="sponsor-partner-loop"
        initial={{ x: -48, clipPath: 'inset(0 100% 0 0)', opacity: 0 }}
        animate={{ x: 0, clipPath: 'inset(0 0% 0 0)', opacity: 1 }}
        exit={{ x: -48, clipPath: 'inset(0 100% 0 0)', opacity: 0 }}
        transition={{ duration: 0.44, ease: EASE.out }}
        className={`fixed broadcast-left z-20 w-[390px] ${bottom}`}
        style={{ filter: 'drop-shadow(0 8px 18px rgba(0,0,0,0.45))' }}
      >
        <div className="flex flex-col">
          <div className="relative z-[3] flex items-end justify-between pl-4 pr-4 -mb-[2px]">
            <span
              className="inline-flex h-[24px] items-center px-5 bc-data text-[10px] font-black tracking-[0.16em] uppercase text-white"
              style={{ background: RIBBON_PALETTE.cobaltGrad, clipPath: RIBBON_CLIPS.slantSm }}
            >
              {heading || 'SPONSOR SPOTLIGHT'}
            </span>
          </div>

          <div className="relative">
            <span
              aria-hidden="true"
              className="absolute inset-0 bg-[#FFCA14] translate-x-[4px] translate-y-[4px]"
              style={{ clipPath: RIBBON_CLIPS.slantSm }}
            />
            <div
              className="relative p-5 text-white"
              style={{ background: RIBBON_PALETTE.gunmetalGrad, clipPath: RIBBON_CLIPS.slantSm }}
            >
              <div className="relative min-h-[76px]">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.div
                    key={current?.id ?? 'empty'}
                    {...CROSSFADE}
                    transition={{ duration: DUR.micro, ease: EASE.out }}
                    className="flex min-h-[76px] w-full items-center gap-3.5"
                  >
                    {current ? (
                      <>
                        <LogoPad sponsor={current} size="h-16 w-[88px]" />
                        <div className="min-w-0">
                          <div className="bc-data text-[10px] font-black tracking-[0.16em] text-[#FFCA14]">{tierOf(current).label}</div>
                          <div className="bc-display truncate text-lg font-black uppercase text-white">{current.name}</div>
                          {current.tagline && <div className="truncate text-xs font-semibold text-[#CBD5E1]">{current.tagline}</div>}
                        </div>
                      </>
                    ) : <p className="text-sm font-bold text-[#CBD5E1]">{showcase?.subheading || 'Belum ada sponsor aktif.'}</p>}
                  </motion.div>
                </AnimatePresence>
              </div>
              {note && <div className="mt-3 border-t border-white/15 pt-2 text-[#CBD5E1]"><QrNote note={note} /></div>}
            </div>
          </div>
        </div>
      </motion.div>
    )
  }

  const columns = COLUMNS[showcase?.columns] || COLUMNS[3]
  return (
    <motion.div
      key="sponsor-slate"
      initial={{ opacity: 0, clipPath: 'inset(0 0 18% 0)' }}
      animate={{ opacity: 1, clipPath: 'inset(0 0 0% 0)' }}
      exit={{ opacity: 0, clipPath: 'inset(18% 0 0 0)' }}
      transition={{ duration: 0.45, ease: EASE.out }}
      className="fixed inset-0 z-20 flex items-center justify-center overflow-hidden px-[96px] py-[54px] text-white"
      style={{ background: 'linear-gradient(135deg, #161D28 0%, #10151E 55%, #192232 100%)' }}
    >
      {/* Subtle diagonal Cobalt & Gold corner slashes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 w-[420px] h-[420px] opacity-25 -rotate-12"
        style={{ background: RIBBON_PALETTE.cobaltGrad }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 w-[360px] h-[180px] opacity-20 -rotate-12"
        style={{ background: RIBBON_PALETTE.goldGrad }}
      />

      <div className="relative z-10 flex max-h-full w-full max-w-[1440px] flex-col gap-5 overflow-y-auto">
        {/* Top Slanted Header */}
        <header className="flex flex-col">
          <div className="flex items-end gap-2 pl-4 -mb-[2px]">
            <span
              className="inline-flex h-[24px] items-center px-5 bc-data text-[10px] font-black uppercase tracking-[0.18em] text-[#1B2028]"
              style={{ background: RIBBON_PALETTE.goldGrad, clipPath: RIBBON_CLIPS.slantSm }}
            >
              OFFICIAL PARTNERS
            </span>
            <span
              className="-ml-2 inline-flex h-[24px] items-center px-5 bc-data text-[10px] font-bold uppercase tracking-[0.18em] text-[#CBD5E1]"
              style={{ background: RIBBON_PALETTE.gunmetalGrad, clipPath: RIBBON_CLIPS.slantSm }}
            >
              {branding?.kicker || 'SIRKUIT'} · {branding?.eventTitle || 'PANJAT TEBING'} · {branding?.eventSubtitle || 'SOLO RAYA 2026'}
            </span>
          </div>

          <div
            className="flex items-center justify-between gap-6 px-8 py-5 text-white"
            style={{
              background: RIBBON_PALETTE.cobaltGrad,
              clipPath: RIBBON_CLIPS.slantBoth,
              boxShadow: 'inset 0 -3px 0 #FFCA14'
            }}
          >
            <div>
              <h2 className="bc-display text-4xl font-black italic uppercase tracking-tight text-white">
                {heading || 'DIDUKUNG OLEH SPONSOR & MITRA RESMI'}
              </h2>
              {showcase?.subheading && (
                <p className="mt-1 bc-data text-sm font-semibold uppercase tracking-[0.12em] text-white/85">
                  {showcase.subheading}
                </p>
              )}
            </div>
            <RibbonSlashes count={4} color="#FFFFFF" animate delay={0.28} className="h-10" />
          </div>
        </header>

        {/* Tiered Sponsor Grid */}
        <div className="flex-1 overflow-y-auto pr-1">
          {active.length ? groupTiers(active).map((tier) => (
            <section key={tier.id} className="mt-4 first:mt-0">
              <div className="mb-2.5 flex items-center gap-2">
                <span className="h-3.5 w-1.5 -skew-x-[20deg]" style={{ backgroundColor: tier.accent }} aria-hidden="true" />
                <h3 className="bc-data text-xs font-black tracking-[0.2em] uppercase text-[#FFCA14]">{tier.label}</h3>
              </div>
              <motion.div variants={BOARD_MOTION} initial="hidden" animate="visible" className={`grid gap-3.5 ${tier.id === 'title' ? COLUMNS[2] : columns}`}>
                {tier.sponsors.map((sponsor) => (
                  <motion.div
                    key={sponsor.id}
                    variants={TILE_MOTION}
                    className="flex min-w-0 items-center gap-4 px-5 py-3.5 text-white"
                    style={{
                      background: RIBBON_PALETTE.gunmetalGrad,
                      clipPath: RIBBON_CLIPS.slantSm,
                      boxShadow: `inset 0 3px 0 ${tier.accent}`
                    }}
                  >
                    <LogoPad sponsor={sponsor} size={tier.pad} />
                    <div className="min-w-0">
                      <div className={`bc-display truncate font-black uppercase text-white ${tier.id === 'title' ? 'text-xl' : 'text-base'}`}>{sponsor.name}</div>
                      {sponsor.tagline && <div className="truncate bc-data text-xs font-semibold text-[#CBD5E1] mt-0.5">{sponsor.tagline}</div>}
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            </section>
          )) : (
            <div
              className="py-16 text-center text-white"
              style={{ background: RIBBON_PALETTE.gunmetalGrad, clipPath: RIBBON_CLIPS.slantBoth }}
            >
              <p className="bc-display text-2xl font-black italic uppercase">Belum Ada Sponsor Aktif</p>
              <p className="mt-1 bc-data text-sm text-[#94A3B8]">Tambahkan sponsor melalui Broadcast Studio → Persiapan → Sponsor.</p>
            </div>
          )}
        </div>

        {/* Bottom Interlocked Slanted Footer */}
        <footer className="flex items-stretch justify-between pl-2">
          <div
            className="inline-flex h-[34px] items-center gap-2 px-6 text-[#1B2028] bc-data text-xs font-black uppercase tracking-[0.14em]"
            style={{ background: RIBBON_PALETTE.white, clipPath: RIBBON_CLIPS.slantSm }}
          >
            {note ? <QrNote note={note} /> : <span>{branding?.channelName || 'FPTI LIVE'}</span>}
          </div>
          <div
            className="inline-flex h-[34px] items-center gap-3 px-6 text-white bc-data text-xs font-bold uppercase tracking-[0.16em]"
            style={{ background: RIBBON_PALETTE.gunmetalDarkGrad, clipPath: RIBBON_CLIPS.slantSm }}
          >
            <span>{branding?.channelName || 'SOLO RAYA CLIMBING'}</span>
            <RibbonSlashes count={2} color="#FFCA14" className="h-3.5" />
          </div>
        </footer>
      </div>
    </motion.div>
  )
}

export function SponsorCornerBug({ sponsors, config, hasReplayBadge, hasHeaderBar, isFrameMode, showsSplitHud, isObservationMode }) {
  const eligible = (sponsors || []).filter((sponsor) => sponsor.placement === 'bug' || sponsor.placement === 'all')
  const [index, setIndex] = useState(0)
  const pinnedId = config?.pinnedSponsorId
  const rotationMs = Math.max(5, parseInt(config?.rotationSeconds, 10) || 18) * 1000

  useEffect(() => {
    if (eligible.length <= 1 || pinnedId) return
    const timer = setInterval(() => setIndex((current) => (current + 1) % eligible.length), rotationMs)
    return () => clearInterval(timer)
  }, [eligible.length, rotationMs, pinnedId])

  const pinned = pinnedId && eligible.find((sponsor) => String(sponsor.id) === String(pinnedId) || Number(sponsor.id) === Number(pinnedId))
  const current = pinned || eligible[index % eligible.length]
  if (!current) return null

  const top = showsSplitHud || isObservationMode ? 'top-[128px]'
    : isFrameMode ? 'top-[230px]'
    : hasHeaderBar ? 'top-[128px]' : 'top-[78px]'
  const positions = {
    'top-right': `${top} broadcast-right`,
    'bottom-right': 'bottom-[174px] broadcast-right',
    'bottom-left': 'bottom-[174px] broadcast-left',
    'top-left': `${hasReplayBadge ? 'top-[184px]' : top} broadcast-left`
  }

  return (
    <motion.div
      initial={{ x: -48, clipPath: 'inset(0 100% 0 0)', opacity: 0 }}
      animate={{ x: 0, clipPath: 'inset(0 0% 0 0)', opacity: 1 }}
      exit={{ x: -48, clipPath: 'inset(0 100% 0 0)', opacity: 0 }}
      transition={{ duration: 0.44, ease: EASE.out }}
      className={`fixed z-20 ${positions[config?.position] || positions['top-left']}`}
    >
      <div className="relative w-[274px]" style={{ filter: 'drop-shadow(0 6px 14px rgba(0,0,0,0.4))' }}>
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-[#FFCA14] translate-x-[3px] translate-y-[3px]"
          style={{ clipPath: RIBBON_CLIPS.slantSm }}
        />
        <div
          className="relative flex min-h-[56px] items-stretch text-white"
          style={{
            background: RIBBON_PALETTE.gunmetalGrad,
            clipPath: RIBBON_CLIPS.slantSm
          }}
        >
          <AnimatePresence initial={false} mode="popLayout">
            <motion.div
              key={current.id}
              {...CROSSFADE}
              transition={{ duration: DUR.exit, ease: EASE.out }}
              className="flex w-full items-center gap-3 px-4 py-2"
            >
              <LogoPad sponsor={current} size="h-[38px] w-[52px]" />
              <div className="min-w-0">
                <div className="bc-data text-[10px] font-bold uppercase tracking-[0.18em] text-[#FFCA14]">{tierOf(current).label}</div>
                <div className="bc-display truncate text-sm font-black uppercase text-white">{current.name}</div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  )
}

export function BroadcastTickerBar({ ticker, sponsors }) {
  const viewport = useRef(null)
  const track = useRef(null)
  const group = useRef(null)
  const [copies, setCopies] = useState(2)
  const message = ticker?.text || TICKER_FALLBACK
  const rail = (sponsors || []).filter((sponsor) => sponsor.placement === 'ticker' || sponsor.placement === 'all')

  useLayoutEffect(() => {
    const element = group.current
    const viewportElement = viewport.current
    const conveyor = track.current
    const item = element.firstElementChild
    const fit = () => {
      const gap = parseFloat(getComputedStyle(element).columnGap) || 0
      const unit = item.offsetWidth + gap
      setCopies(Math.max(2, Math.ceil(viewportElement.clientWidth / Math.max(1, unit))))
      const width = Math.max(1200, element.offsetWidth || 0)
      conveyor.style.setProperty('--broadcast-ticker-duration', `${Math.max(45, width / 26)}s`)
    }
    const observer = new ResizeObserver(fit)
    observer.observe(viewportElement)
    observer.observe(item)
    fit()
    return () => observer.disconnect()
  }, [copies, message])

  return (
    <motion.div
      initial={{ y: 40, clipPath: 'inset(0 100% 0 0)', opacity: 0 }}
      animate={{ y: 0, clipPath: 'inset(0 0% 0 0)', opacity: 1 }}
      exit={{ y: 36, clipPath: 'inset(0 100% 0 0)', opacity: 0 }}
      transition={{ duration: 0.48, ease: EASE.out }}
      className="fixed broadcast-bottom broadcast-left broadcast-right z-30 flex h-11 items-center overflow-hidden border border-white/15 text-white"
      style={{
        background: RIBBON_PALETTE.gunmetalDarkGrad,
        boxShadow: 'inset 0 -2px 0 #FFCA14, 0 6px 20px rgba(0,0,0,0.42)'
      }}
    >
      <div
        className="flex h-full shrink-0 items-center gap-2 pl-5 pr-8 text-white"
        style={{
          background: RIBBON_PALETTE.cobaltGrad,
          clipPath: RIBBON_CLIPS.slantRight
        }}
      >
        <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#FFCA14]" />
        <span className="bc-data text-xs font-black tracking-[0.2em] uppercase">INFO SIARAN</span>
      </div>
      <div ref={viewport} className="min-w-0 flex-1 overflow-hidden" aria-label={message}>
        <style>{`@keyframes broadcastStageTickerRoll {
          from { transform: translate3d(0, 0, 0); }
          to { transform: translate3d(-50%, 0, 0); }
        }`}</style>
        <div
          ref={track}
          aria-hidden="true"
          className="bc-data flex w-max whitespace-nowrap text-sm font-bold uppercase tracking-[0.14em]"
          style={{ willChange: 'transform', animation: 'broadcastStageTickerRoll var(--broadcast-ticker-duration, 56s) linear infinite' }}
        >
          {[0, 1].map((duplicate) => (
            <div key={duplicate} ref={duplicate === 0 ? group : undefined} className="inline-flex items-center shrink-0 gap-10 pr-10">
              {Array.from({ length: copies }, (_, index) => (
                <span key={index} className="inline-flex shrink-0 items-center gap-10">
                  {message}
                  <RibbonSlashes count={2} color="#FFCA14" className="h-3.5" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
      {ticker?.showSponsors && rail.length > 0 && (
        <div className="flex h-full shrink-0 items-center gap-2 border-l border-white/15 bg-[#1B2028] px-4">
          <span className="bc-data text-xs font-bold tracking-[0.16em] text-[#FFCA14]">SPONSORS</span>
          {rail.slice(0, 5).map((sponsor) => (
            <span key={sponsor.id} aria-label={sponsor.name}><LogoPad sponsor={sponsor} size="h-7 w-11" /></span>
          ))}
        </div>
      )}
    </motion.div>
  )
}
