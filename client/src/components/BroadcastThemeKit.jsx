import { Users } from 'lucide-react'
import {
  COBALT,
  COBALT_DEEP,
  COBALT_MID,
  RIBBON_PALETTE,
  RIBBON_CLIPS,
  RibbonSlashes,
  parseTimeToSeconds,
  formatBroadcastSeconds,
  formatReactionTime,
  formatSpeedResult,
  getSpeedWinners,
  formatClockTime,
  normalizeRoundLabel,
  broadcastCategoryTitle,
  formatBroadcastShortName,
  boulderAttempts,
  broadcastPosition,
  extractCleanName,
  extractParenTeam,
  resolveBroadcastLogos,
  BroadcastPlate,
  TripleSlashAccent,
  ClimbingHoldSvg,
  MountainPeaksSvg,
  ClimberWallSvg,
  CategoryBannerPill,
  RoundBadgePill,
  StatusModePill,
  RoundPhasePill,
  ChampionshipCornerBug,
  ChampionshipHeaderBar
} from './broadcast-stage/BroadcastSvgsAndChrome'
import {
  SoloRayaBoulderLowerThird,
  SoloRayaSpeedLowerThird,
  AthleteIntroSpotlight,
  TickValue
} from './broadcast-stage/BroadcastLowerThirds'
import {
  SoloRayaTimerCard,
  SoloRayaDockedLeaderboard,
  SoloRayaFullLeaderboardCard,
  StartListOverlayCard
} from './broadcast-stage/BroadcastLeaderboards'
import { PodiumCelebrationCard } from './broadcast-stage/BroadcastPodiumCeremony'
import { BroadcastOpeningSlate } from './broadcast-stage/BroadcastOpeningSlate'
import {
  GeneratedSponsorBoard,
  SponsorCornerBug,
  BroadcastTickerBar
} from './broadcast-stage/BroadcastSponsorSuite'
import { BroadcastBreakBumper } from './broadcast-stage/BroadcastBreakBumper'
import { BroadcastStingerOverlay } from './broadcast-stage/BroadcastStingerOverlay'

export {
  COBALT,
  COBALT_DEEP,
  COBALT_MID,
  RIBBON_PALETTE,
  RIBBON_CLIPS,
  RibbonSlashes,
  parseTimeToSeconds,
  formatBroadcastSeconds,
  formatReactionTime,
  formatSpeedResult,
  getSpeedWinners,
  formatClockTime,
  normalizeRoundLabel,
  broadcastCategoryTitle,
  formatBroadcastShortName,
  boulderAttempts,
  broadcastPosition,
  extractCleanName,
  extractParenTeam,
  resolveBroadcastLogos,
  BroadcastPlate,
  TripleSlashAccent,
  ClimbingHoldSvg,
  MountainPeaksSvg,
  ClimberWallSvg,
  CategoryBannerPill,
  RoundBadgePill,
  StatusModePill,
  RoundPhasePill,
  ChampionshipCornerBug,
  ChampionshipHeaderBar,
  SoloRayaBoulderLowerThird,
  SoloRayaSpeedLowerThird,
  AthleteIntroSpotlight,
  TickValue,
  SoloRayaTimerCard,
  SoloRayaDockedLeaderboard,
  SoloRayaFullLeaderboardCard,
  StartListOverlayCard,
  PodiumCelebrationCard,
  BroadcastOpeningSlate,
  BroadcastOpeningSlate as GeneratedIntroSlate,
  GeneratedSponsorBoard,
  SponsorCornerBug,
  BroadcastTickerBar,
  BroadcastBreakBumper,
  BroadcastStingerOverlay
}

// ============================================================================
// NON-CAMERA STUDIO FILL CARDS (SIDEBAR STACK & SPLIT-SCREEN STANDBY SLATE)
// ============================================================================

export function BroadcastSidebarRail({
  leaderboard = [],
  dockedTitle = 'LEADERBOARD',
  category = 'boulder',
  maxRows = 6,
  climbers = [],
  focusedClimberId = null,
  activeClimberIds = [],
  timerState = null,
  showTimer = false,
  sponsors = [],
  branding = {},
  competition = null,
  roundBadge = 'FINAL',
  isLoading = false
}) {
  const isBoulder = category === 'boulder'
  const logos = resolveBroadcastLogos(branding).slice(0, 3)

  const highlightedIds = [
    ...(focusedClimberId ? [focusedClimberId] : []),
    ...(activeClimberIds || [])
  ]

  const upcomingClimbers = (() => {
    if (!climbers || climbers.length === 0) return []
    const focusedIdx = focusedClimberId
      ? climbers.findIndex((c) => Number(c.id) === Number(focusedClimberId))
      : -1
    const ordered =
      focusedIdx >= 0
        ? [...climbers.slice(focusedIdx + 1), ...climbers.slice(0, focusedIdx)]
        : climbers
    return ordered
      .filter((c) => Number(c.id) !== Number(focusedClimberId))
      .slice(0, 3)
  })()

  const totalTops = isBoulder
    ? (leaderboard || []).reduce((acc, r) => acc + (r.scores || []).filter((s) => s.isTop).length, 0)
    : 0
  const totalZones = isBoulder
    ? (leaderboard || []).reduce((acc, r) => acc + (r.scores || []).filter((s) => s.isZone).length, 0)
    : 0

  const partnerSponsors = (sponsors || []).slice(0, 4)
  const crestSubtitle = broadcastCategoryTitle(competition?.name, branding?.eventSubtitle || 'SOLO RAYA 2026')

  return (
    <div className="h-full min-h-0 flex flex-col justify-start gap-3">
      {showTimer && timerState && (
        <SoloRayaTimerCard timerState={timerState} wrapClassName="w-full flex-shrink-0" />
      )}

      <SoloRayaDockedLeaderboard
        leaderboard={leaderboard}
        category={category}
        title={dockedTitle}
        maxRows={maxRows}
        focusedClimberIds={highlightedIds}
        wrapClassName="min-h-0 flex-shrink overflow-hidden"
        branding={branding}
        isLoading={isLoading}
      />

      {/* On Deck / Rotation Queue Card */}
      <BroadcastPlate as="section" tone="obsidian" wrapClassName="flex-shrink-0" className="p-0 overflow-hidden">
        <div className="px-3.5 py-2 bg-[#08173B] border-b border-white/15 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Users size={14} className="text-[#DC1C2E] flex-shrink-0" aria-hidden="true" />
            <span className="bc-display text-xs font-black italic uppercase tracking-[0.14em] text-white truncate">
              {isBoulder ? 'ON DECK · UP NEXT' : 'HEAT & START ORDER'}
            </span>
          </div>
          <span className="h-3 w-1 bg-[#DC1C2E] flex-shrink-0" aria-hidden="true" />
        </div>

        <div className="p-2.5 space-y-1.5">
          {isLoading && upcomingClimbers.length === 0 ? (
            Array.from({ length: 3 }, (_, idx) => (
              <div
                key={`deck-skel-${idx}`}
                className="flex items-center gap-2.5 px-2.5 py-2 bg-white/5 border border-white/10"
              >
                <span className="skeleton-shimmer-dark h-5 w-8 flex-shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="skeleton-shimmer-dark h-3.5 w-3/4" />
                  <div className="skeleton-shimmer-dark h-3 w-1/2" />
                </div>
                <span className="skeleton-shimmer-dark h-3.5 w-12 flex-shrink-0" />
              </div>
            ))
          ) : upcomingClimbers.length > 0 ? (
            upcomingClimbers.map((c, idx) => (
              <div
                key={c.id || idx}
                className="flex items-center gap-2.5 px-2.5 py-2 bg-white/[0.04] border border-white/10"
              >
                <span className="bc-data px-2 py-0.5 bg-[#08173B] border border-white/20 text-xs font-bold text-white flex-shrink-0">
                  {c.bib_number ? `#${String(c.bib_number).padStart(2, '0')}` : '—'}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-bold text-white truncate leading-tight">
                    {formatBroadcastShortName(c.name, 24)}
                  </div>
                  {c.team && (
                    <div className="bc-data text-xs font-bold text-[#94A3B8] uppercase tracking-wider truncate mt-0.5">
                      {c.team}
                    </div>
                  )}
                </div>
                <span className={`bc-data text-xs font-black uppercase tracking-wider flex-shrink-0 ${idx === 0 ? 'text-[#EAB308]' : 'text-[#94A3B8]'}`}>
                  {idx === 0 ? 'NEXT' : 'ON DECK'}
                </span>
              </div>
            ))
          ) : (
            <div className="grid grid-cols-3 gap-2 py-1 text-center">
              <div className="bg-white/[0.04] border border-white/10 py-1.5 px-1">
                <div className="bc-data text-[11px] font-bold text-[#94A3B8] uppercase">ATHLETES</div>
                <div className="text-lg font-bold text-white bc-data">{climbers.length || leaderboard.length || 0}</div>
              </div>
              <div className="bg-white/[0.04] border border-white/10 py-1.5 px-1">
                <div className="bc-data text-[11px] font-bold text-[#94A3B8] uppercase">{isBoulder ? 'TOP' : 'ROUND'}</div>
                <div className="text-lg font-bold text-[#EAB308] bc-data">
                  {isBoulder ? totalTops : normalizeRoundLabel(roundBadge).slice(0, 6)}
                </div>
              </div>
              <div className="bg-white/[0.04] border border-white/10 py-1.5 px-1">
                <div className="bc-data text-[11px] font-bold text-[#94A3B8] uppercase">{isBoulder ? 'ZONE' : 'STATUS'}</div>
                <div className="text-lg font-bold text-[#10B981] bc-data">
                  {isBoulder ? totalZones : 'LIVE'}
                </div>
              </div>
            </div>
          )}
        </div>
      </BroadcastPlate>

      {/* Studio Partner / Championship Crest Card */}
      <BroadcastPlate
        as="section"
        tone="cobalt"
        wrapClassName="flex-1 min-h-[116px] flex"
        className="relative w-full h-full p-3.5 overflow-hidden flex flex-col justify-between"
      >
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {logos.map((logoUrl, idx) => (
              <div
                key={`${logoUrl}-${idx}`}
                className="size-8 bg-white p-1 flex items-center justify-center overflow-hidden flex-shrink-0"
              >
                <img src={logoUrl} alt="" className="w-full h-full object-contain" />
              </div>
            ))}
            <span className="ml-0.5 bc-data text-xs font-bold tracking-[0.16em] uppercase text-[#94A3B8] truncate">
              {partnerSponsors.length > 0 ? 'OFFICIAL PARTNERS' : 'OFFICIAL BROADCAST'}
            </span>
          </div>
          <span className="h-3.5 w-1 bg-[#DC1C2E] flex-shrink-0" aria-hidden="true" />
        </div>

        {partnerSponsors.length > 0 ? (
          <div className="relative z-10 grid grid-cols-2 gap-2 my-auto py-1.5">
            {partnerSponsors.map((sp) => (
              <div
                key={sp.id}
                className="h-11 bg-[#F4F5F7] border border-white/20 px-2 py-1 flex items-center gap-2"
              >
                <img src={sp.logo_url} alt={sp.name} className="h-7 w-7 object-contain flex-shrink-0" />
                <span className="text-xs font-black text-[#08173B] uppercase truncate leading-tight">
                  {sp.name}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="relative z-10 my-auto py-1 space-y-2.5">
            <div>
              <div className="bc-display text-lg font-black italic uppercase tracking-tight text-white leading-tight truncate">
                {branding?.kicker || 'SIRKUIT'} {branding?.eventTitle || 'PANJAT TEBING'}
              </div>
              <div className="bc-data text-xs font-bold text-[#94A3B8] uppercase tracking-[0.14em] mt-0.5 truncate">
                {crestSubtitle}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-[#090D16] border border-white/15 px-2 py-1.5 text-center">
                <div className="bc-data text-[10px] font-bold text-[#94A3B8] uppercase">ATHLETES</div>
                <div className="text-lg font-bold text-white leading-tight bc-data">{climbers.length || leaderboard.length || 0}</div>
              </div>
              <div className="bg-[#090D16] border border-white/15 px-2 py-1.5 text-center">
                <div className="bc-data text-[10px] font-bold text-[#94A3B8] uppercase">{isBoulder ? 'TOPS' : 'ROUND'}</div>
                <div className="text-lg font-bold text-[#EAB308] leading-tight bc-data">
                  {isBoulder ? totalTops : normalizeRoundLabel(roundBadge).slice(0, 5)}
                </div>
              </div>
              <div className="bg-[#090D16] border border-white/15 px-2 py-1.5 text-center">
                <div className="bc-data text-[10px] font-bold text-[#94A3B8] uppercase">{isBoulder ? 'ZONES' : 'FEED'}</div>
                <div className="text-lg font-bold text-[#10B981] leading-tight bc-data">
                  {isBoulder ? totalZones : 'LIVE'}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="relative z-10 flex items-center justify-between pt-2 border-t border-white/15 bc-data text-xs font-bold uppercase tracking-[0.14em] text-[#94A3B8]">
          <span className="truncate">{branding?.channelName || 'Solo Raya Climbing'}</span>
          <span className="text-white flex-shrink-0">{normalizeRoundLabel(roundBadge)}</span>
        </div>
      </BroadcastPlate>
    </div>
  )
}

export function SplitSlotStandbySlate({
  routeNum,
  nextClimber = null,
  statusLabel = 'MENUNGGU ROTASI',
  branding = {}
}) {
  return (
    <div className="absolute inset-0 z-0 broadcast-studio-standby overflow-hidden flex flex-col items-center justify-center p-5 text-center">
      <div className="relative z-10 flex flex-col items-center gap-2.5 max-w-[92%]">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#090D16] border border-white/15 bc-data text-xs font-bold tracking-[0.18em] text-[#F4F5F7] uppercase">
          <span className="size-1.5 bg-[#DC1C2E]" aria-hidden="true" />
          <span>BOULDER {routeNum} · {statusLabel}</span>
        </div>
        {nextClimber ? (
          <div className="mt-1 px-4 py-2.5 bg-[#090D16] border border-white/15 border-l-2 border-l-[#EAB308]">
            <div className="bc-data text-[11px] font-bold uppercase tracking-[0.18em] text-[#EAB308]">
              BERIKUTNYA DI JALUR B{routeNum}
            </div>
            <div className="bc-display text-base font-black text-white uppercase truncate max-w-[280px] mt-0.5">
              {nextClimber.bib_number ? `#${String(nextClimber.bib_number).padStart(2, '0')} · ` : ''}
              {extractCleanName(nextClimber.name)}
            </div>
          </div>
        ) : (
          <div className="bc-display text-base font-black italic uppercase tracking-wider text-white/85">
            {branding?.eventTitle || 'PANJAT TEBING'} · {branding?.eventSubtitle || 'SOLO RAYA 2026'}
          </div>
        )}
      </div>
    </div>
  )
}
