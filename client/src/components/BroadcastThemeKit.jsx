import { Users } from 'lucide-react'
import {
  COBALT,
  COBALT_DEEP,
  COBALT_MID,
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
        <div className="px-3.5 py-2 bg-[#12369E]/90 border-b border-sky-300/25 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Users size={15} className="text-sky-300 flex-shrink-0" aria-hidden="true" />
            <span className="bc-display text-sm font-black italic uppercase tracking-wider text-white truncate">
              {isBoulder ? 'ON DECK • UP NEXT' : 'HEAT & START ORDER'}
            </span>
          </div>
          <TripleSlashAccent color="#38BDF8" className="h-3.5" size="sm" />
        </div>

        <div className="p-2.5 space-y-1.5">
          {isLoading && upcomingClimbers.length === 0 ? (
            Array.from({ length: 3 }, (_, idx) => (
              <div
                key={`deck-skel-${idx}`}
                className="flex items-center gap-2.5 px-2.5 py-2 rounded bg-white/5 border border-sky-300/15"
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
                className="flex items-center gap-2.5 px-2.5 py-2 rounded bg-white/5 border border-sky-300/15"
              >
                <span className="bc-data px-2 py-0.5 rounded bg-sky-400/20 border border-sky-300/40 text-sm font-bold text-sky-200 flex-shrink-0">
                  {c.bib_number ? `#${String(c.bib_number).padStart(2, '0')}` : '—'}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-bold text-white truncate leading-tight">
                    {formatBroadcastShortName(c.name, 24)}
                  </div>
                  {c.team && (
                    <div className="text-sm font-semibold text-sky-200/85 uppercase tracking-wide truncate mt-0.5">
                      {c.team}
                    </div>
                  )}
                </div>
                <span className="text-sm font-extrabold uppercase tracking-wider text-amber-300 flex-shrink-0">
                  {idx === 0 ? 'NEXT' : 'ON DECK'}
                </span>
              </div>
            ))
          ) : (
            <div className="grid grid-cols-3 gap-2 py-1 text-center">
              <div className="rounded bg-white/5 border border-sky-300/15 py-1.5 px-1">
                <div className="text-sm font-bold text-sky-300 uppercase">ATHLETES</div>
                <div className="text-lg font-bold text-white bc-data">{climbers.length || leaderboard.length || 0}</div>
              </div>
              <div className="rounded bg-white/5 border border-sky-300/15 py-1.5 px-1">
                <div className="text-sm font-bold text-sky-300 uppercase">{isBoulder ? 'TOP' : 'ROUND'}</div>
                <div className="text-lg font-bold text-emerald-400 bc-data">
                  {isBoulder ? totalTops : normalizeRoundLabel(roundBadge).slice(0, 6)}
                </div>
              </div>
              <div className="rounded bg-white/5 border border-sky-300/15 py-1.5 px-1">
                <div className="text-sm font-bold text-sky-300 uppercase">{isBoulder ? 'ZONE' : 'STATUS'}</div>
                <div className="text-lg font-bold text-amber-300 bc-data">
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
        <MountainPeaksSvg
          color="rgba(255,255,255,0.22)"
          className="pointer-events-none absolute -bottom-1 -right-2 w-[78%] h-20 opacity-45"
        />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {logos.map((logoUrl, idx) => (
              <div
                key={`${logoUrl}-${idx}`}
                className="w-8 h-8 rounded bg-white p-0.5 flex items-center justify-center overflow-hidden shadow flex-shrink-0"
              >
                <img src={logoUrl} alt="" className="w-full h-full object-contain" />
              </div>
            ))}
            <span className="ml-0.5 text-sm font-black tracking-[0.12em] uppercase text-sky-200 truncate">
              {partnerSponsors.length > 0 ? 'OFFICIAL PARTNERS' : 'OFFICIAL BROADCAST'}
            </span>
          </div>
          <TripleSlashAccent color="#FFFFFF" className="h-3.5 flex-shrink-0" size="sm" />
        </div>

        {partnerSponsors.length > 0 ? (
          <div className="relative z-10 grid grid-cols-2 gap-2 my-auto py-1.5">
            {partnerSponsors.map((sp) => (
              <div
                key={sp.id}
                className="h-11 rounded bg-white/95 border border-[#0A2472]/30 px-2 py-1 flex items-center gap-2 shadow-sm"
              >
                <img src={sp.logo_url} alt={sp.name} className="h-7 w-7 object-contain flex-shrink-0" />
                <span className="text-sm font-black text-[#0A2472] uppercase truncate leading-tight">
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
              <div className="text-sm font-bold text-sky-200 uppercase tracking-wider mt-0.5 truncate">
                {crestSubtitle}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded bg-white/10 border border-white/15 px-2 py-1.5 text-center">
                <div className="text-sm font-bold text-sky-200 uppercase">ATHLETES</div>
                <div className="text-lg font-bold text-white leading-tight bc-data">{climbers.length || leaderboard.length || 0}</div>
              </div>
              <div className="rounded bg-white/10 border border-white/15 px-2 py-1.5 text-center">
                <div className="text-sm font-bold text-sky-200 uppercase">{isBoulder ? 'TOPS' : 'ROUND'}</div>
                <div className="text-lg font-bold text-emerald-300 leading-tight bc-data">
                  {isBoulder ? totalTops : normalizeRoundLabel(roundBadge).slice(0, 5)}
                </div>
              </div>
              <div className="rounded bg-white/10 border border-white/15 px-2 py-1.5 text-center">
                <div className="text-sm font-bold text-sky-200 uppercase">{isBoulder ? 'ZONES' : 'FEED'}</div>
                <div className="text-lg font-bold text-amber-300 leading-tight bc-data">
                  {isBoulder ? totalZones : 'LIVE'}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="relative z-10 flex items-center justify-between pt-1.5 border-t border-white/15 text-sm font-bold uppercase tracking-wider text-sky-100/90">
          <span className="truncate">{branding?.channelName || 'Solo Raya Climbing'}</span>
          <span className="text-sky-200/80 flex-shrink-0">{normalizeRoundLabel(roundBadge)}</span>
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
    <div className="absolute inset-0 z-0 broadcast-studio-standby overflow-hidden flex flex-col items-center justify-center p-4 text-center">
      <ClimberWallSvg
        color="rgba(147, 197, 253, 0.25)"
        className="pointer-events-none absolute -left-2 bottom-0 h-[78%] w-24 opacity-60"
      />
      <MountainPeaksSvg
        color="rgba(147, 197, 253, 0.22)"
        className="pointer-events-none absolute right-0 bottom-0 w-56 h-16 opacity-65"
      />
      <div className="relative z-10 flex flex-col items-center gap-2 max-w-[92%]">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-sky-300/35 text-sm font-black tracking-[0.14em] text-sky-200 uppercase">
          <ClimbingHoldSvg className="w-4 h-4" color="#38BDF8" />
          <span>BOULDER {routeNum} • {statusLabel}</span>
        </div>
        {nextClimber ? (
          <div className="mt-1 px-3.5 py-2 rounded-lg bg-[#051030]/85 border border-sky-300/25 shadow">
            <div className="text-sm font-extrabold uppercase tracking-wider text-amber-300">
              BERIKUTNYA DI JALUR B{routeNum}
            </div>
            <div className="bc-display text-base font-black text-white uppercase truncate max-w-[280px]">
              {nextClimber.bib_number ? `#${String(nextClimber.bib_number).padStart(2, '0')} • ` : ''}
              {extractCleanName(nextClimber.name)}
            </div>
          </div>
        ) : (
          <div className="bc-display text-base font-black italic uppercase tracking-wider text-white/85">
            {branding?.eventTitle || 'PANJAT TEBING'} • {branding?.eventSubtitle || 'SOLO RAYA 2026'}
          </div>
        )}
      </div>
    </div>
  )
}
