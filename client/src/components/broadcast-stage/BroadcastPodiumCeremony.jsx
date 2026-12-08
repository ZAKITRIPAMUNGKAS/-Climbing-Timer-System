import { useLayoutEffect, useMemo, useRef } from 'react'
import { gsap } from 'gsap'
import { Medal } from 'lucide-react'
import { GSAP_EASE } from '../../lib/broadcastMotion'
import {
  BroadcastPlate,
  formatSpeedResult,
  formatBroadcastShortName,
  resolveBroadcastLogos
} from './BroadcastSvgsAndChrome'

const PENDING_LABEL = 'Menunggu Pengesahan Juri'

// ============================================================================
// SPEED FINALS RESOLUTION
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
// OLYMPIC / FIFA ARCHITECTURAL PODIUM
// ============================================================================

const SLOT_META = {
  1: { label: '1ST · GOLD', pedestal: 192, bar: '#EAB308', badgeBg: '#EAB308', badgeInk: '#090D16' },
  2: { label: '2ND · SILVER', pedestal: 148, bar: '#CBD5E1', badgeBg: '#CBD5E1', badgeInk: '#090D16' },
  3: { label: '3RD · BRONZE', pedestal: 112, bar: '#C8814A', badgeBg: '#C8814A', badgeInk: '#FFFFFF' }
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
        className="relative overflow-hidden border border-white/15 border-b-0 px-5 pt-5 pb-4 flex flex-col items-center text-center gap-3 bg-[#090D16]"
        style={{ boxShadow: `inset 0 3px 0 ${meta.bar}` }}
      >
        <span
          className="px-3 py-1 bc-data text-xs font-black uppercase tracking-[0.18em]"
          style={{ backgroundColor: meta.badgeBg, color: meta.badgeInk }}
        >
          {meta.label}
        </span>

        {/* Sharp architectural portrait frame (no rotating rainbow circle halo) */}
        <div
          className={`relative flex items-center justify-center bg-[#08173B] overflow-hidden ${champion ? 'size-28' : 'size-22'}`}
          style={{ border: `2px solid ${meta.bar}` }}
        >
          {item?.photo ? (
            <img src={item.photo} alt={item.name || ''} className="w-full h-full object-cover" />
          ) : (
            <span className="bc-data text-2xl font-bold text-white">
              {item?.bib_number ? `#${padBib(item.bib_number)}` : rank}
            </span>
          )}
        </div>

        <div className="min-w-0 w-full">
          <div className={`bc-display font-black uppercase leading-tight truncate ${item ? 'text-white' : 'text-[#94A3B8] italic'} ${champion ? 'text-xl' : 'text-lg'}`}>
            {name}
          </div>
          {item?.team && (
            <div className="bc-data text-xs font-bold tracking-[0.14em] uppercase text-[#94A3B8] truncate mt-1">
              {item.team}
            </div>
          )}
        </div>

        {item && (
          <div className="w-full pt-3 border-t border-white/10 flex items-center justify-center gap-5 text-[#CBD5E1]">
            {category === 'boulder' ? (
              <>
                <div className="bc-data text-xs font-bold tracking-wider">TOP <strong className="text-base text-[#EAB308] ml-1">{tops}</strong></div>
                <div className="bc-data text-xs font-bold tracking-wider">ZONE <strong className="text-base text-[#10B981] ml-1">{zones}</strong></div>
                <div className="bc-data text-xs font-bold tracking-wider">SKOR <strong className="text-base text-white ml-1">{Number(item.totalScore || 0).toFixed(1)}</strong></div>
              </>
            ) : (
              <div className="bc-data text-xs font-bold tracking-wider">
                TIME <strong className={`text-xl ml-1 ${champion ? 'text-[#EAB308]' : 'text-white'}`}>{formatSpeedResult(item.total_time, item.status || 'VALID')}</strong>
              </div>
            )}
          </div>
        )}

        {champion && (
          <span
            aria-hidden="true"
            className="pc-sheen pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-[18deg]"
            style={{ background: 'linear-gradient(90deg, transparent, rgba(234,179,8,0.35), transparent)', opacity: 0 }}
          />
        )}
      </div>

      {/* Architectural Pedestal */}
      <div
        className="relative flex items-start justify-center overflow-hidden bg-[#08173B] border-x border-b border-white/15"
        style={{
          height: meta.pedestal,
          boxShadow: `inset 0 3px 0 ${meta.bar}`
        }}
      >
        <span className="bc-data text-6xl font-bold text-white opacity-15 mt-3 select-none" aria-hidden="true">
          {rank}
        </span>
      </div>
    </div>
  )
}

function padBib(bib) {
  return String(bib).padStart(2, '0')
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
      tl.fromTo(rootRef.current, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.45, ease: GSAP_EASE.inOut, clearProps: 'clipPath' }, 0)
        .fromTo('.pc-header', { y: -16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35 }, 0.08)
        .fromTo('.pc-slot-3', { y: 50, opacity: 0 }, { y: 0, opacity: 1, duration: 0.48 }, 0.25)
        .fromTo('.pc-slot-2', { y: 55, opacity: 0 }, { y: 0, opacity: 1, duration: 0.52 }, 0.62)
        .fromTo('.pc-slot-1', { y: 70, opacity: 0, scale: 0.97 }, { y: 0, opacity: 1, scale: 1, duration: 0.65, ease: GSAP_EASE.out }, 1.0)
        .fromTo('.pc-sheen', { xPercent: 0, opacity: 0 }, { xPercent: 420, opacity: 1, duration: 1.0, ease: 'power2.inOut' }, 1.45)
        .set('.pc-sheen', { opacity: 0 })

      const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      if (reduce) tl.progress(1)
    }, rootRef)
    return () => ctx.revert()
  }, [signature])

  return (
    <div ref={rootRef} className="pc-backdrop w-full flex justify-center">
      <BroadcastPlate as="section" tone="obsidian" className="broadcast-results">
        <header className="pc-header broadcast-results-heading" style={{ borderTopColor: '#EAB308' }}>
          {logos.map((logo, idx) => (
            <div key={`${logo}-${idx}`} className="size-8 bg-white p-1 flex items-center justify-center flex-shrink-0">
              <img src={logo} alt="" className="w-full h-full object-contain" />
            </div>
          ))}
          <Medal size={21} className="text-[#EAB308]" aria-hidden="true" />
          <h2>{title}</h2>
          <span className="ml-auto text-right bc-data text-xs font-bold uppercase tracking-[0.16em] text-[#94A3B8] truncate">
            {subtitle}
          </span>
        </header>

        <div className="px-10 pt-10 grid grid-cols-3 gap-6 items-end bg-[#08173B]">
          <PodiumSlot rank={2} item={silver} category={category} />
          <PodiumSlot rank={1} item={gold} category={category} />
          <PodiumSlot rank={3} item={bronze} category={category} />
        </div>
      </BroadcastPlate>
    </div>
  )
}

export default PodiumCelebrationCard
