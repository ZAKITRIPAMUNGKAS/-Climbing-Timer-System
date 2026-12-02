import { useLayoutEffect, useMemo, useRef } from 'react'
import { gsap } from 'gsap'
import { Medal } from 'lucide-react'
import { GSAP_EASE } from '../../lib/broadcastMotion'
import {
  BroadcastPlate,
  TripleSlashAccent,
  formatSpeedResult,
  formatBroadcastShortName,
  resolveBroadcastLogos
} from './BroadcastSvgsAndChrome'

const PENDING_LABEL = 'Menunggu Pengesahan Juri'

// ============================================================================
// SPEED FINALS RESOLUTION (P0 #6)
// ============================================================================

function laneEntry(match, lane, rank) {
  return {
    id: match[`climber_${lane}_id`],
    rank,
    name: match[`climber_${lane}_name`] || null,
    bib_number: match[`climber_${lane}_bib`],
    total_time: match[`climber_${lane}_total_time`],
    status: match[`climber_${lane}_status`],
    team: match[`climber_${lane}_team`] || null,
    photo: match[`climber_${lane}_photo`] || null
  }
}

/** Returns [winnerEntry, loserEntry] or [null, null] while the judge has not ratified a winner. */
export function resolveSpeedFinal(match, winRank, loseRank) {
  if (!match || match.winner_id == null) return [null, null]
  const winner = String(match.winner_id)
  const isA = winner === String(match.climber_a_id)
  const isB = winner === String(match.climber_b_id)
  if (!isA && !isB) return [null, null]
  return isA
    ? [laneEntry(match, 'a', winRank), laneEntry(match, 'b', loseRank)]
    : [laneEntry(match, 'b', winRank), laneEntry(match, 'a', loseRank)]
}

export function resolvePodium(list, category, speedRound) {
  const rows = list || []
  if (category === 'boulder' || speedRound !== 'finals') {
    return [rows[0] || null, rows[1] || null, rows[2] || null]
  }
  const bigFinal = rows.find((m) => String(m.stage || '').toLowerCase().includes('big'))
  const smallFinal = rows.find((m) => String(m.stage || '').toLowerCase().includes('small'))
  const [gold, silver] = resolveSpeedFinal(bigFinal, 1, 2)
  const [bronze] = resolveSpeedFinal(smallFinal, 3, 4)
  return [gold, silver, bronze]
}

// ============================================================================
// PODIUM CARD
// ============================================================================

const SLOT_META = {
  1: { label: '1ST • GOLD', pedestal: 200, ring: 'var(--bc-gold, #F5C542)', badge: 'bg-gradient-to-b from-[#F5C542] to-[#C9971C] text-[#1A1200]' },
  2: { label: '2ND • SILVER', pedestal: 160, ring: 'var(--bc-silver, #C9D1DC)', badge: 'bg-gradient-to-b from-[#E5E9EF] to-[#9AA4B2] text-[#0B1220]' },
  3: { label: '3RD • BRONZE', pedestal: 120, ring: 'var(--bc-bronze, #C8814A)', badge: 'bg-gradient-to-b from-[#E0A374] to-[#8C5326] text-white' }
}

function PodiumSlot({ rank, item, category }) {
  const meta = SLOT_META[rank]
  const champion = rank === 1
  const name = item?.name ? formatBroadcastShortName(item.name, 24) : PENDING_LABEL
  const tops = (item?.scores || []).filter((s) => s.isTop).length
  const zones = (item?.scores || []).filter((s) => s.isZone).length

  return (
    <div className={`pc-slot pc-slot-${rank} flex flex-col items-stretch justify-end min-w-0`} style={{ willChange: 'transform, opacity' }}>
      <div
        className={`relative overflow-hidden rounded-t-xl border border-b-0 px-4 pt-4 pb-3 flex flex-col items-center text-center gap-2.5 ${
          champion ? 'border-[#F5C542]/70 bg-[#0D2259]' : 'border-sky-300/25 bg-[#081a4a]'
        }`}
      >
        <span className={`px-3 py-1 rounded-full text-sm font-black uppercase tracking-[0.14em] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] ${meta.badge}`}>
          {meta.label}
        </span>

        <div className={`relative flex items-center justify-center ${champion ? 'w-28 h-28' : 'w-20 h-20'}`}>
          {champion && (
            <span
              aria-hidden="true"
              className="pc-halo absolute -inset-2 rounded-full"
              style={{ background: 'conic-gradient(from 0deg, #F5C542, #FFF3C4, #C9971C, #FFF3C4, #F5C542)' }}
            />
          )}
          <div
            className="relative w-full h-full rounded-full overflow-hidden bg-[#071642] flex items-center justify-center"
            style={{ boxShadow: `0 0 0 3px ${meta.ring}` }}
          >
            {item?.photo ? (
              <img src={item.photo} alt={item.name || ''} className="w-full h-full object-cover" />
            ) : (
              <span className="bc-data text-2xl font-bold text-white">
                {item?.bib_number ? `#${item.bib_number}` : rank}
              </span>
            )}
          </div>
        </div>

        <div className="min-w-0 w-full">
          <div className={`bc-display font-extrabold uppercase leading-tight truncate ${item ? 'text-white' : 'text-sky-200/70 italic'} ${champion ? 'text-xl' : 'text-lg'}`}>
            {name}
          </div>
          {item?.team && <div className="text-sm font-bold tracking-[0.06em] uppercase text-sky-300 truncate mt-0.5">{item.team}</div>}
        </div>

        {item && (
          <div className="w-full pt-2.5 border-t border-sky-300/15 flex items-center justify-center gap-4 text-sky-100">
            {category === 'boulder' ? (
              <>
                <div className="text-sm font-bold">TOP <strong className="bc-data text-lg text-white">{tops}</strong></div>
                <div className="text-sm font-bold">ZONE <strong className="bc-data text-lg text-white">{zones}</strong></div>
                <div className="text-sm font-bold">SKOR <strong className="bc-data text-lg text-white">{Number(item.totalScore || 0).toFixed(1)}</strong></div>
              </>
            ) : (
              <div className="text-sm font-bold">
                TIME <strong className={`bc-data text-xl ${champion ? 'text-[#F5C542]' : 'text-white'}`}>{formatSpeedResult(item.total_time, item.status || 'VALID')}</strong>
              </div>
            )}
          </div>
        )}

        {champion && (
          <span
            aria-hidden="true"
            className="pc-sheen pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-[18deg]"
            style={{ background: 'linear-gradient(90deg, transparent, rgba(255,243,196,0.55), transparent)', opacity: 0 }}
          />
        )}
      </div>

      {/* Pedestal */}
      <div
        className="relative flex items-start justify-center overflow-hidden"
        style={{
          height: meta.pedestal,
          background: 'linear-gradient(180deg, #13306F 0%, #071642 70%, #040D29 100%)',
          boxShadow: `inset 0 2px 0 ${meta.ring}, inset 0 3px 12px rgba(0,0,0,0.45)`
        }}
      >
        <span className="bc-data text-6xl font-bold text-white opacity-15 mt-3 select-none" aria-hidden="true">{rank}</span>
      </div>
    </div>
  )
}

export function PodiumCelebrationCard({
  title = 'OFFICIAL PODIUM',
  subtitle = 'JUARA KEJUARAAN RESMI',
  category = 'boulder',
  list = [],
  speedRound = 'finals',
  branding
}) {
  const rootRef = useRef(null)
  const logos = resolveBroadcastLogos(branding)
  const [gold, silver, bronze] = useMemo(() => resolvePodium(list, category, speedRound), [list, category, speedRound])
  const signature = [gold, silver, bronze].map((p) => (p ? `${p.id ?? p.climber_id ?? p.name}` : '-')).join('|')

  useLayoutEffect(() => {
    if (!rootRef.current) return undefined
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: GSAP_EASE.out } })
      tl.fromTo(rootRef.current, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.5, ease: GSAP_EASE.inOut, clearProps: 'clipPath' }, 0)
        .fromTo('.pc-header', { y: -24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4 }, 0)
        .fromTo('.pc-slot-3', { y: 65, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55 }, 0.35)
        .fromTo('.pc-slot-2', { y: 65, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6 }, 0.78)
        .fromTo('.pc-slot-1', { y: 90, opacity: 0, scale: 0.96 }, { y: 0, opacity: 1, scale: 1, duration: 0.8, ease: GSAP_EASE.snap }, 1.25)
        .fromTo('.pc-sheen', { xPercent: 0, opacity: 0 }, { xPercent: 420, opacity: 1, duration: 1.1, ease: 'power2.inOut' }, 1.75)
        .set('.pc-sheen', { opacity: 0 })

      gsap.to('.pc-halo', { rotation: 360, duration: 6, ease: 'none', repeat: -1, transformOrigin: '50% 50%' })

      const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      if (reduce) tl.progress(1)
    }, rootRef)
    return () => ctx.revert()
  }, [signature])

  return (
    <div ref={rootRef} className="pc-backdrop w-full flex justify-center">
      <BroadcastPlate as="section" tone="obsidian" className="broadcast-results">
        <header className="pc-header broadcast-results-heading">
          {logos.map((logo, idx) => (
            <img key={`${logo}-${idx}`} src={logo} alt="" className="size-8 bg-white object-contain" />
          ))}
          <Medal size={22} className="text-amber-300" aria-hidden="true" />
          <h2>{title}</h2>
          <span className="ml-auto text-right text-sm font-semibold truncate">{subtitle}</span>
          <TripleSlashAccent color="#F5C542" className="h-5" size="sm" />
        </header>

        <div
          className="px-8 pt-8 grid grid-cols-3 gap-5 items-end"
          style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(245,197,66,0.14), transparent 60%), linear-gradient(180deg, #071642 0%, #030A20 100%)' }}
        >
          <PodiumSlot rank={2} item={silver} category={category} />
          <PodiumSlot rank={1} item={gold} category={category} />
          <PodiumSlot rank={3} item={bronze} category={category} />
        </div>
      </BroadcastPlate>
    </div>
  )
}

export default PodiumCelebrationCard
