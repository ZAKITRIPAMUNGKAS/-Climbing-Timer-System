import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { QrCode } from 'lucide-react'
import { DUR, EASE } from '../../lib/broadcastMotion'
import { BroadcastPlate, TripleSlashAccent } from './BroadcastSvgsAndChrome'

const TIERS = [
  { id: 'title', label: 'TITLE SPONSOR', pad: 'w-[110px] h-[68px]', tile: 'border-amber-400/70 bg-amber-400/10', compact: 'h-12 w-20' },
  { id: 'official', label: 'OFFICIAL PARTNER', pad: 'w-[88px] h-[52px]', tile: 'border-sky-400/45 bg-blue-600/15', compact: 'h-10 w-16' },
  { id: 'supporting', label: 'SUPPORTED BY', pad: 'w-[64px] h-[40px]', tile: 'border-slate-400/40 bg-slate-500/10', compact: 'h-8 w-14' }
]
const COLUMNS = { 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4' }
const TICKER_FALLBACK = 'SIRKUIT PANJAT TEBING SOLO RAYA 2026'
const CROSSFADE = { initial: { opacity: 0, scale: 0.98 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.98 } }
const BOARD_MOTION = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.06 } }
}
const TILE_MOTION = {
  hidden: { opacity: 0, y: 12 },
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
    <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-white p-1.5 ${size}`}>
      {sponsor.logo_url
        ? <img src={sponsor.logo_url} alt="" className="h-full w-full object-contain" />
        : <span aria-hidden="true" className="text-sm font-black text-[#0A2472]">{sponsor.name?.slice(0, 2)}</span>}
    </span>
  )
}

export function BroadcastSponsorGlass({ sponsors }) {
  if (!sponsors.length) return null

  return (
    <div className="rounded-xl border border-current/20 bg-white/10 px-5 py-4 text-center shadow-lg backdrop-blur-md">
      <div data-sponsor-beat className="mb-3 text-sm font-black tracking-[0.16em]">OFFICIAL SPONSORS &amp; PARTNERS</div>
      <div className="flex flex-wrap justify-center gap-3">
        {groupTiers(sponsors).flatMap((tier) => tier.sponsors.map((sponsor) => (
          <div key={sponsor.id} data-sponsor-beat className={`flex min-w-0 items-center gap-2.5 rounded-lg border px-3 py-1.5 ${tier.tile}`}>
            <LogoPad sponsor={sponsor} size={tier.compact} />
            <span className="max-w-48 truncate text-sm font-black uppercase">{sponsor.name}</span>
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
      <motion.div key="sponsor-strip" initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }}
        transition={{ duration: DUR.plate, ease: EASE.out }} className={`fixed broadcast-left broadcast-right z-20 ${bottom}`}>
        <BroadcastPlate tone={dark ? 'obsidian' : 'paper'} className="flex items-center justify-between gap-5 px-5 py-3">
          <div className="flex shrink-0 items-center gap-3">
            <span className="rounded bg-[#0A2472] px-3 py-2 text-sm font-black uppercase tracking-wider text-white">{heading || 'OFFICIAL SPONSORS'}</span>
            <TripleSlashAccent color={dark ? '#38BDF8' : '#0A2472'} className="h-5" size="sm" />
          </div>
          <div className="relative flex min-w-0 flex-1 items-center justify-center gap-3 overflow-hidden">
            {active.length ? active.slice(0, 6).map((sponsor) => (
              <div key={sponsor.id} className="flex min-w-0 items-center gap-2 rounded-md border border-current/20 px-2 py-1">
                <LogoPad sponsor={sponsor} size="h-8 w-12" />
                <span className="truncate text-sm font-black uppercase">{sponsor.name}</span>
              </div>
            )) : <span className="truncate text-sm font-bold">{showcase?.subheading || branding?.eventSubtitle || TICKER_FALLBACK}</span>}
            <motion.div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-full bg-gradient-to-r from-transparent via-white/20 to-transparent"
              animate={{ x: ['-100%', '100%'] }} transition={{ duration: 1.15, repeat: Infinity, repeatDelay: 4.5, ease: 'linear' }}
              style={{ willChange: 'transform' }} />
          </div>
          <QrNote note={note} />
        </BroadcastPlate>
      </motion.div>
    )
  }

  if (mode === 'partner-loop') {
    const current = active[index % active.length]
    return (
      <motion.div key="sponsor-partner-loop" initial={{ x: -24, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -24, opacity: 0 }}
        transition={{ duration: DUR.plate, ease: EASE.out }} className={`fixed broadcast-left z-20 w-[360px] ${bottom}`}>
        <BroadcastPlate tone={dark ? 'obsidian' : 'paper'} className="p-4">
          <div className="mb-3 flex items-center justify-between gap-3 border-b border-current/20 pb-2">
            <span className="text-sm font-black uppercase tracking-wider">{heading || 'SPONSOR SPOTLIGHT'}</span>
            <TripleSlashAccent color={dark ? '#38BDF8' : '#0A2472'} className="h-4" size="sm" />
          </div>
          <div className="relative min-h-[76px]">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div key={current?.id ?? 'empty'} {...CROSSFADE} transition={{ duration: DUR.micro, ease: 'linear' }}
                className="flex min-h-[76px] w-full items-center gap-3">
                {current ? (
                  <>
                    <LogoPad sponsor={current} size="h-16 w-20" />
                    <div className="min-w-0">
                      <div className="text-sm font-black tracking-wider">{tierOf(current).label}</div>
                      <div className="truncate text-lg font-black">{current.name}</div>
                      {current.tagline && <div className="truncate text-sm font-semibold">{current.tagline}</div>}
                    </div>
                  </>
                ) : <p className="text-sm font-bold">{showcase?.subheading || 'Belum ada sponsor aktif.'}</p>}
              </motion.div>
            </AnimatePresence>
          </div>
          {note && <div className="mt-3 border-t border-current/20 pt-2"><QrNote note={note} /></div>}
        </BroadcastPlate>
      </motion.div>
    )
  }

  const columns = COLUMNS[showcase?.columns] || COLUMNS[3]
  return (
    <motion.div key="sponsor-slate" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className={`fixed inset-0 z-20 flex items-center justify-center overflow-hidden px-[96px] py-[54px] ${dark ? 'bg-[#030A20] text-white' : 'bg-[#EAF0FB] text-[#0A2472]'}`}>
      <div className="max-h-full w-full max-w-[1420px] overflow-y-auto">
        <BroadcastPlate tone={dark ? 'obsidian' : 'paper'} className="px-10 py-8">
          <header className="mb-5 flex items-center justify-between gap-6 border-b border-current/20 pb-4">
            <div>
              <p className="text-sm font-black uppercase tracking-[0.18em]">{branding?.kicker || 'Sirkuit'} {branding?.eventTitle || 'Panjat Tebing'} {branding?.eventSubtitle || 'Solo Raya 2026'}</p>
              <h2 className="bc-display mt-1 text-4xl font-black italic uppercase">{heading || 'DIDUKUNG OLEH SPONSOR & MITRA RESMI'}</h2>
              {showcase?.subheading && <p className="mt-1 text-base font-semibold">{showcase.subheading}</p>}
            </div>
            <TripleSlashAccent color={dark ? '#38BDF8' : '#0A2472'} className="h-8 shrink-0" size="lg" />
          </header>
          {active.length ? groupTiers(active).map((tier) => (
            <section key={tier.id} className="mt-4">
              <h3 className="mb-2 text-sm font-black tracking-[0.16em]">{tier.label}</h3>
              <motion.div variants={BOARD_MOTION} initial="hidden" animate="visible" className={`grid gap-3 ${tier.id === 'title' ? COLUMNS[2] : columns}`}>
                {tier.sponsors.map((sponsor) => (
                  <motion.div key={sponsor.id} variants={TILE_MOTION}
                    className={`flex min-w-0 items-center gap-3 border px-4 py-2 [clip-path:polygon(10px_0,100%_0,100%_calc(100%-10px),calc(100%-10px)_100%,0_100%,0_10px)] ${tier.tile}`}>
                    <LogoPad sponsor={sponsor} size={tier.pad} />
                    <div className="min-w-0">
                      <div className={`truncate font-black uppercase ${tier.id === 'title' ? 'text-xl' : 'text-sm'}`}>{sponsor.name}</div>
                      {sponsor.tagline && <div className="truncate text-sm font-semibold">{sponsor.tagline}</div>}
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            </section>
          )) : <p className="py-12 text-center text-base font-bold">Belum ada sponsor aktif.</p>}
          {note && <div className="mt-5 border-t border-current/20 pt-3"><QrNote note={note} /></div>}
        </BroadcastPlate>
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
    <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}
      transition={{ duration: DUR.plate, ease: EASE.out }} className={`fixed z-20 ${positions[config?.position] || positions['top-left']}`}>
      <div className="relative min-h-[60px] w-[268px] border border-sky-400/45 bg-[#061338]/95 text-white shadow-xl [clip-path:polygon(10px_0,100%_0,100%_83%,96%_100%,0_100%,0_10px)]">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div key={current.id} {...CROSSFADE} transition={{ duration: DUR.exit, ease: 'linear' }}
            className="flex w-full items-center gap-3 px-3.5 py-2">
            <LogoPad sponsor={current} size="h-[42px] w-[56px]" />
            <div className="min-w-0">
              <div className="text-sm font-black uppercase tracking-wider text-sky-300">{tierOf(current).label}</div>
              <div className="bc-display truncate text-sm font-black uppercase">{current.name}</div>
            </div>
          </motion.div>
        </AnimatePresence>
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
      conveyor.style.setProperty('--broadcast-ticker-duration', `${Math.max(24, width / 48)}s`)
    }
    const observer = new ResizeObserver(fit)
    observer.observe(viewportElement)
    observer.observe(item)
    fit()
    return () => observer.disconnect()
  }, [copies, message])

  return (
    <motion.div initial={{ y: 28, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 28, opacity: 0 }}
      transition={{ duration: DUR.plate, ease: EASE.out }}
      className="fixed broadcast-bottom broadcast-left broadcast-right z-30 flex h-12 items-center overflow-hidden border-t-2 border-[#0A2472] bg-white text-[#0A2472] shadow-2xl">
      <div className="flex h-full shrink-0 items-center gap-2 bg-[#0A2472] pl-4 pr-7 text-white [clip-path:polygon(0_0,100%_0,92%_100%,0_100%)]">
        <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-[#E11D2E]" />
        <span className="text-sm font-black italic tracking-widest">INFO SIARAN</span>
      </div>
      <div ref={viewport} className="min-w-0 flex-1 overflow-hidden" aria-label={message}>
        <style>{`@keyframes broadcastStageTickerRoll {
          from { transform: translate3d(0, 0, 0); }
          to { transform: translate3d(-50%, 0, 0); }
        }`}</style>
        <div ref={track} aria-hidden="true" className="bc-display flex w-max whitespace-nowrap text-sm font-black italic uppercase tracking-wide"
          style={{ willChange: 'transform', animation: 'broadcastStageTickerRoll var(--broadcast-ticker-duration, 30s) linear infinite' }}>
          {[0, 1].map((duplicate) => (
            <div key={duplicate} ref={duplicate === 0 ? group : undefined} className="inline-flex items-center shrink-0 gap-10 pr-10">
              {Array.from({ length: copies }, (_, index) => (
                <span key={index} className="inline-flex shrink-0 items-center gap-10">
                  {message}<TripleSlashAccent color="#0A2472" className="h-3.5" size="sm" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
      {ticker?.showSponsors && rail.length > 0 && (
        <div className="flex h-full shrink-0 items-center gap-2 border-l-2 border-[#0A2472] bg-[#F4F8FF] px-4">
          <span className="text-sm font-black italic tracking-wider">SPONSORS</span>
          {rail.slice(0, 5).map((sponsor) => (
            <span key={sponsor.id} aria-label={sponsor.name}><LogoPad sponsor={sponsor} size="h-8 w-12" /></span>
          ))}
        </div>
      )}
    </motion.div>
  )
}
