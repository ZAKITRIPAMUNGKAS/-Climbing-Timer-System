import React, { useId, useMemo } from 'react';
import { Check, Clock, Pause, Play, Search, Sparkles } from 'lucide-react';

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2538EB]';

export const GRAPHICS_TABS = [
  { id: 'lower-third', label: 'Lower Third' },
  { id: 'scoreboard', label: 'Scoreboard' },
  { id: 'header', label: 'Header' },
  { id: 'transition', label: 'Transition' },
  { id: 'background', label: 'Background' },
  { id: 'sponsor', label: 'Sponsor' },
];

export const GRAPHICS_TEMPLATES = [
  { id: 'lt-default', category: 'lower-third', title: 'Lower Third – Atlet (Default)' },
  { id: 'lt-simple', category: 'lower-third', title: 'Lower Third – Simple' },
  { id: 'lt-club', category: 'lower-third', title: 'Lower Third – Info Klub' },
  { id: 'lt-category', category: 'lower-third', title: 'Lower Third – Kategori' },
  { id: 'sb-full', category: 'scoreboard', title: 'Leaderboard Penuh' },
  { id: 'sb-pip', category: 'scoreboard', title: 'PiP + Standings' },
  { id: 'sb-startlist', category: 'scoreboard', title: 'Start List Rotasi' },
  { id: 'sb-podium', category: 'scoreboard', title: 'Podium Juara 1-2-3' },
  { id: 'hd-soloraya', category: 'header', title: 'Header Event & Logo' },
  { id: 'hd-timer', category: 'header', title: 'Countdown Timer Corner' },
  { id: 'hd-replay', category: 'header', title: 'Slow-Mo Replay Bug' },
  { id: 'hd-athlete', category: 'header', title: 'Athlete Profile Intro Card' },
  { id: 'tr-wipe', category: 'transition', title: 'Diagonal Wipe' },
  { id: 'tr-shutter', category: 'transition', title: 'Vertical Shutter' },
  { id: 'tr-split', category: 'transition', title: 'Center Split' },
  { id: 'tr-fade', category: 'transition', title: 'Fade Smooth' },
  { id: 'bg-intro', category: 'background', title: 'Opening Intro Slate' },
  { id: 'bg-bumper', category: 'background', title: 'Break / Intermission' },
  { id: 'bg-chroma', category: 'background', title: 'Chroma Key Green' },
  { id: 'bg-simwall', category: 'background', title: 'Climbing Wall Backdrop' },
  { id: 'sp-bug', category: 'sponsor', title: 'Corner Bug Rotasi' },
  { id: 'sp-showcase', category: 'sponsor', title: 'Sponsor Board Slate' },
  { id: 'sp-ticker', category: 'sponsor', title: 'Running Ticker + Sponsor' },
];

const TAB_LABEL = Object.fromEntries(GRAPHICS_TABS.map((t) => [t.id, t.label]));

const BEVEL_R = { clipPath: 'polygon(0 0, 100% 0, calc(100% - 8px) 100%, 0 100%)' };
const BEVEL_BOTH = { clipPath: 'polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)' };

function abbreviateClub(club) {
  const words = String(club || '').trim().split(/\s+/).filter(Boolean);
  const last = words[words.length - 1] || 'KRA';
  return last.slice(0, 3).toUpperCase();
}

/* ---------- Miniature preview renderer ---------- */

function PreviewCanvas({ children, className = '' }) {
  return (
    <div
      className={`relative aspect-video w-full overflow-hidden rounded-lg bg-[radial-gradient(ellipse_at_30%_20%,#1E293B_0%,#0B111E_70%)] ${className}`}
    >
      {children}
    </div>
  );
}

function TemplatePreview({ id, sample }) {
  const { name, club, bib, badge, clubCode } = sample;

  switch (id) {
    case 'lt-default':
      return (
        <PreviewCanvas>
          <div className="absolute bottom-[14%] left-[5%] right-[5%] flex h-[24%] items-stretch text-white">
            <div className="flex items-center bg-[#E11D23] px-1.5 font-mono text-[9px] font-black" style={BEVEL_R}>
              {bib}
            </div>
            <div className="-ml-1 flex min-w-0 flex-1 items-center gap-1 bg-[#0A2472] pl-2.5 pr-3" style={BEVEL_R}>
              <span className="truncate text-[9px] font-black uppercase tracking-wide">{name}</span>
              <span className="text-[7px] font-semibold text-blue-200/80">/ {clubCode}</span>
            </div>
            <div className="-ml-1 grid grid-cols-4 items-center gap-0.5 bg-white px-1.5 text-center text-[#0A2472]" style={BEVEL_BOTH}>
              {[
                ['TOP', '1'],
                ['ZONE', '1'],
                ['ATT', '1'],
                ['SCORE', '25.0'],
              ].map(([k, v]) => (
                <div key={k} className="leading-none">
                  <div className="text-[4.5px] font-bold text-slate-500">{k}</div>
                  <div className="font-mono text-[7px] font-black tabular-nums">{v}</div>
                </div>
              ))}
            </div>
          </div>
        </PreviewCanvas>
      );
    case 'lt-simple':
      return (
        <PreviewCanvas>
          <div className="absolute bottom-[16%] left-[6%] flex h-[20%] w-[52%] items-stretch text-white">
            <div className="w-1.5 -skew-x-12 bg-[#E11D23]" />
            <div className="ml-1 flex flex-1 items-center bg-gradient-to-r from-[#167BFF] to-[#0A2472] px-2" style={BEVEL_R}>
              <span className="truncate text-[9px] font-black uppercase tracking-wider">{name}</span>
            </div>
          </div>
        </PreviewCanvas>
      );
    case 'lt-club':
      return (
        <PreviewCanvas>
          <div className="absolute bottom-[12%] left-[6%] w-[64%] text-white">
            <div className="flex h-4 items-center bg-[#0A2472] pl-2 pr-4" style={BEVEL_R}>
              <span className="truncate text-[9px] font-black uppercase">{name}</span>
              <span className="ml-1 font-mono text-[7px] text-blue-200">#{bib}</span>
            </div>
            <div className="mt-0.5 flex h-3 w-[88%] items-center gap-1">
              <div className="h-full w-1.5 bg-[#E11D23]" style={BEVEL_R} />
              <div className="flex h-full flex-1 items-center bg-white px-1.5" style={BEVEL_R}>
                <span className="truncate text-[6.5px] font-bold uppercase text-[#0A2472]">{club}</span>
              </div>
            </div>
          </div>
        </PreviewCanvas>
      );
    case 'lt-category':
      return (
        <PreviewCanvas>
          <div className="absolute bottom-[16%] left-[6%] right-[18%] flex h-[20%] items-stretch text-white">
            <div className="flex items-center bg-[#E11D23] px-2" style={BEVEL_R}>
              <span className="whitespace-nowrap text-[8px] font-black uppercase tracking-wider">{badge}</span>
            </div>
            <div className="-ml-1 flex flex-1 items-center bg-[#0A2472] pl-3" style={BEVEL_R}>
              <span className="text-[6.5px] font-semibold uppercase tracking-wide text-blue-200">Solo Raya 2026</span>
            </div>
          </div>
        </PreviewCanvas>
      );
    case 'sb-full':
      return (
        <PreviewCanvas>
          <div className="absolute inset-[10%] rounded-sm border border-white/10 bg-[#0A2472]/80 p-1">
            <div className="mb-0.5 h-1.5 w-1/2 bg-[#E11D23]" />
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className={`mt-0.5 flex h-[13%] items-center gap-1 px-0.5 ${i === 0 ? 'bg-white/25' : 'bg-white/10'}`}>
                <span className="font-mono text-[5px] font-bold text-white">{i + 1}</span>
                <span className="h-0.5 flex-1 bg-white/40" />
                <span className="h-0.5 w-3 bg-[#10B981]" />
              </div>
            ))}
          </div>
        </PreviewCanvas>
      );
    case 'sb-pip':
      return (
        <PreviewCanvas>
          <div className="absolute left-[6%] top-[12%] h-[60%] w-[52%] rounded-sm border border-[#167BFF]/60 bg-slate-700/60">
            <Play className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 text-white/60" aria-hidden="true" />
          </div>
          <div className="absolute right-[6%] top-[12%] w-[32%] space-y-0.5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex h-2 items-center gap-0.5 bg-[#0A2472] px-0.5">
                <span className="font-mono text-[5px] text-white">{i + 1}</span>
                <span className="h-0.5 flex-1 bg-white/40" />
              </div>
            ))}
          </div>
        </PreviewCanvas>
      );
    case 'sb-startlist':
      return (
        <PreviewCanvas>
          <div className="absolute inset-y-[12%] right-[8%] w-[42%] space-y-0.5">
            <div className="h-2 bg-[#E11D23] px-1 text-[5px] font-bold leading-[8px] text-white">START LIST</div>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className={`flex h-2 items-center gap-0.5 px-0.5 ${i === 1 ? 'bg-[#167BFF]' : 'bg-[#0A2472]'}`}>
                <span className="font-mono text-[5px] text-white">B{i + 1}</span>
                <span className="h-0.5 flex-1 bg-white/40" />
              </div>
            ))}
          </div>
        </PreviewCanvas>
      );
    case 'sb-podium':
      return (
        <PreviewCanvas>
          <div className="absolute bottom-[12%] left-1/2 flex -translate-x-1/2 items-end gap-0.5">
            {[
              ['2', 'h-5', 'bg-slate-300'],
              ['1', 'h-7', 'bg-amber-400'],
              ['3', 'h-4', 'bg-amber-700'],
            ].map(([n, h, c]) => (
              <div key={n} className={`flex w-5 ${h} items-start justify-center ${c} pt-0.5`}>
                <span className="text-[7px] font-black text-[#0A2472]">{n}</span>
              </div>
            ))}
          </div>
        </PreviewCanvas>
      );
    case 'hd-soloraya':
      return (
        <PreviewCanvas>
          <div className="absolute left-[5%] right-[5%] top-[8%] flex h-[18%] items-center gap-1 bg-[#0A2472] px-1.5" style={BEVEL_R}>
            <span className="h-2.5 w-2.5 rounded-full bg-[#E11D23]" />
            <span className="text-[6.5px] font-black uppercase text-white">FPTI Karanganyar</span>
            <span className="text-[6px] font-semibold text-blue-200">· Solo Raya 2026</span>
          </div>
        </PreviewCanvas>
      );
    case 'hd-timer':
      return (
        <PreviewCanvas>
          <div className="absolute right-[5%] top-[8%] flex items-center gap-1 rounded-sm bg-[#0A2472] px-1.5 py-0.5 text-white">
            <Clock className="h-2.5 w-2.5 text-[#E11D23]" aria-hidden="true" />
            <span className="font-mono text-[9px] font-black tabular-nums">03:45</span>
          </div>
        </PreviewCanvas>
      );
    case 'hd-replay':
      return (
        <PreviewCanvas className="grayscale-[30%]">
          <div className="absolute left-[5%] top-[8%] flex items-center gap-1 bg-[#E11D23] px-1.5 py-0.5" style={BEVEL_R}>
            <span className="text-[7px] font-black italic tracking-wider text-white">REPLAY</span>
            <span className="text-[6px] font-bold text-white/80">0.5×</span>
          </div>
          <div className="absolute inset-x-0 bottom-0 h-1 bg-[#E11D23]/60" />
        </PreviewCanvas>
      );
    case 'hd-athlete':
      return (
        <PreviewCanvas>
          <div className="absolute inset-y-[14%] left-[8%] flex w-[60%] overflow-hidden rounded-sm border border-white/15 bg-[#0A2472]">
            <div className="w-[38%] bg-gradient-to-b from-slate-500 to-slate-700" />
            <div className="flex-1 space-y-0.5 p-1">
              <div className="truncate text-[7px] font-black uppercase text-white">{name}</div>
              <div className="truncate text-[5px] text-blue-200">{club}</div>
              <div className="h-0.5 w-3/4 bg-[#E11D23]" />
              <div className="h-0.5 w-1/2 bg-white/30" />
            </div>
          </div>
        </PreviewCanvas>
      );
    case 'tr-wipe':
      return (
        <PreviewCanvas>
          <div className="absolute inset-0 bg-[#0A2472]" style={{ clipPath: 'polygon(55% 0, 100% 0, 100% 100%, 25% 100%)' }} />
          <div className="absolute inset-0 bg-[#E11D23]" style={{ clipPath: 'polygon(50% 0, 55% 0, 25% 100%, 20% 100%)' }} />
        </PreviewCanvas>
      );
    case 'tr-shutter':
      return (
        <PreviewCanvas>
          <div className="absolute inset-0 flex">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex-1 border-r border-[#0B111E]" style={{ background: i % 2 ? '#0A2472' : '#167BFF', transform: `translateY(${i * 8 - 20}%)` }} />
            ))}
          </div>
        </PreviewCanvas>
      );
    case 'tr-split':
      return (
        <PreviewCanvas>
          <div className="absolute inset-y-0 left-0 w-[38%] bg-[#0A2472]" />
          <div className="absolute inset-y-0 right-0 w-[38%] bg-[#0A2472]" />
          <div className="absolute inset-y-0 left-[38%] w-0.5 bg-[#E11D23]" />
          <div className="absolute inset-y-0 right-[38%] w-0.5 bg-[#E11D23]" />
        </PreviewCanvas>
      );
    case 'tr-fade':
      return (
        <PreviewCanvas>
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#0A2472]/60 to-[#0A2472]" />
          <Sparkles className="absolute right-[12%] top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/70" aria-hidden="true" />
        </PreviewCanvas>
      );
    case 'bg-intro':
      return (
        <PreviewCanvas className="bg-[linear-gradient(135deg,#0A2472_0%,#070B14_100%)]">
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5">
            <div className="h-0.5 w-6 bg-[#E11D23]" />
            <span className="text-[8px] font-black uppercase tracking-widest text-white">Solo Raya 2026</span>
            <span className="text-[5px] uppercase tracking-wider text-blue-200">Kejuaraan Panjat Tebing</span>
          </div>
        </PreviewCanvas>
      );
    case 'bg-bumper':
      return (
        <PreviewCanvas className="bg-[linear-gradient(135deg,#1E293B_0%,#070B14_100%)]">
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5">
            <span className="text-[8px] font-black uppercase tracking-widest text-white">Istirahat</span>
            <span className="font-mono text-[7px] tabular-nums text-[#E11D23]">05:00</span>
          </div>
        </PreviewCanvas>
      );
    case 'bg-chroma':
      return (
        <PreviewCanvas className="!bg-[#00B140]">
          <span className="absolute bottom-1 right-1.5 font-mono text-[6px] font-bold text-black/50">#00B140</span>
        </PreviewCanvas>
      );
    case 'bg-simwall':
      return (
        <PreviewCanvas className="bg-[linear-gradient(160deg,#334155_0%,#0F172A_100%)]">
          {[
            [15, 20, 'bg-[#E11D23]'],
            [35, 55, 'bg-amber-400'],
            [55, 30, 'bg-[#167BFF]'],
            [72, 65, 'bg-[#10B981]'],
            [82, 18, 'bg-fuchsia-400'],
            [25, 75, 'bg-[#167BFF]'],
          ].map(([x, y, c], i) => (
            <span key={i} className={`absolute h-1.5 w-2 rounded-full ${c}`} style={{ left: `${x}%`, top: `${y}%` }} />
          ))}
        </PreviewCanvas>
      );
    case 'sp-bug':
      return (
        <PreviewCanvas>
          <div className="absolute bottom-[8%] right-[5%] flex h-4 items-center gap-1 rounded-sm border border-white/15 bg-white/90 px-1.5">
            <span className="h-2 w-2 rounded-sm bg-[#E11D23]" />
            <span className="text-[6px] font-black uppercase text-[#0A2472]">Sponsor</span>
          </div>
        </PreviewCanvas>
      );
    case 'sp-showcase':
      return (
        <PreviewCanvas className="bg-[linear-gradient(135deg,#0F172A_0%,#070B14_100%)]">
          <div className="absolute inset-[14%] grid grid-cols-3 gap-1">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="rounded-sm border border-white/10 bg-white/10" />
            ))}
          </div>
        </PreviewCanvas>
      );
    case 'sp-ticker':
      return (
        <PreviewCanvas>
          <div className="absolute inset-x-0 bottom-0 flex h-[16%] items-center bg-[#0A2472]">
            <div className="flex h-full items-center bg-[#E11D23] px-1.5 text-[6px] font-black text-white">INFO</div>
            <div className="flex flex-1 gap-1.5 overflow-hidden px-1.5">
              <span className="h-0.5 w-6 shrink-0 bg-white/50" />
              <span className="h-0.5 w-4 shrink-0 bg-white/50" />
              <span className="h-0.5 w-8 shrink-0 bg-white/50" />
            </div>
            <div className="flex h-full items-center bg-white px-1.5 text-[5.5px] font-black text-[#0A2472]">LOGO</div>
          </div>
        </PreviewCanvas>
      );
    default:
      return <PreviewCanvas />;
  }
}

/* ---------- Quick focus pill bar ---------- */

function Pill({ active, onClick, children, label, tone = 'blue' }) {
  const activeClass =
    tone === 'emerald'
      ? 'bg-emerald-600 text-white shadow-sm'
      : tone === 'red'
        ? 'bg-[#E11D23] text-white shadow-sm'
        : 'bg-[#2538EB] text-white shadow-sm';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active === undefined ? undefined : active}
      className={`inline-flex h-7 min-w-[2rem] items-center justify-center gap-1 rounded-lg px-2 text-[11px] font-bold tabular-nums transition-colors ${FOCUS_RING} ${
        active ? activeClass : tone === 'emerald' ? 'text-emerald-700 hover:bg-emerald-50' : 'text-slate-600 hover:bg-white hover:text-slate-900'
      }`}
    >
      {children}
    </button>
  );
}

function FocusPillBar({
  activeCategory,
  boulderFocusMode,
  onChangeBoulderFocusMode,
  boulderFocusRoute,
  totalBoulders,
  onChangeBoulderFocusRoute,
  onNextRotationRoute,
  onTimerPreset,
}) {
  const routes = Array.from({ length: Math.max(1, Number(totalBoulders) || 4) }, (_, i) => i + 1);

  return (
    <div
      role="toolbar"
      aria-label={activeCategory === 'boulder' ? 'Fokus rute boulder' : 'Kontrol timer'}
      className="flex flex-wrap items-center gap-0.5 rounded-xl border border-slate-200/80 bg-[#F4F6FA] p-1"
    >
      {activeCategory === 'boulder' ? (
        <>
          <Pill
            active={boulderFocusMode === 'route'}
            onClick={() => onChangeBoulderFocusMode?.('route')}
            label="Mode fokus per rute"
          >
            Rute
          </Pill>
          <Pill
            active={boulderFocusMode === 'climber'}
            onClick={() => onChangeBoulderFocusMode?.('climber')}
            label="Mode fokus per atlet"
          >
            Atlet
          </Pill>
          <span aria-hidden="true" className="mx-1 h-4 w-px bg-slate-300" />
          {routes.map((r) => (
            <Pill
              key={r}
              active={Number(boulderFocusRoute) === r}
              onClick={() => onChangeBoulderFocusRoute?.(r)}
              label={`Fokus boulder ${r}`}
            >
              B{r}
            </Pill>
          ))}
          <Pill onClick={onNextRotationRoute} label="Rotasi ke rute berikutnya" tone="emerald">
            Rotasi
          </Pill>
        </>
      ) : (
        <>
          <Pill onClick={() => onTimerPreset?.({ action: 'start' })} label="Mulai timer">
            <Play className="h-3 w-3 fill-current text-emerald-600" aria-hidden="true" />
            Start
          </Pill>
          <Pill onClick={() => onTimerPreset?.({ action: 'pause' })} label="Jeda timer">
            <Pause className="h-3 w-3 text-amber-600" aria-hidden="true" />
            Pause
          </Pill>
          <Pill onClick={() => onTimerPreset?.({ action: 'reset' })} label="Reset timer">
            <Clock className="h-3 w-3" aria-hidden="true" />
            Reset
          </Pill>
        </>
      )}
    </div>
  );
}

/* ---------- Main gallery ---------- */

export function StudioGraphicsGallery({
  activeCategoryTab = 'lower-third',
  onChangeCategoryTab,
  searchQuery = '',
  onChangeSearchQuery,
  selectedTemplateId,
  onSelectTemplate,
  sampleAthleteName = 'BAYEM',
  sampleAthleteClub = 'FPTI Karanganyar',
  sampleBib = '02',
  sampleCategoryBadge = 'BOULDER FINAL',
  activeCategory = 'boulder',
  boulderFocusMode = 'route',
  onChangeBoulderFocusMode,
  boulderFocusRoute = 1,
  totalBoulders = 4,
  onChangeBoulderFocusRoute,
  onNextRotationRoute,
  onTimerPreset,
}) {
  const baseId = useId();
  const query = String(searchQuery || '').trim().toLowerCase();

  const sample = useMemo(
    () => ({
      name: sampleAthleteName || 'BAYEM',
      club: sampleAthleteClub || 'FPTI Karanganyar',
      bib: sampleBib || '02',
      badge: sampleCategoryBadge || 'BOULDER FINAL',
      clubCode: abbreviateClub(sampleAthleteClub || 'FPTI Karanganyar'),
    }),
    [sampleAthleteName, sampleAthleteClub, sampleBib, sampleCategoryBadge],
  );

  const visibleTemplates = useMemo(() => {
    if (query) {
      return GRAPHICS_TEMPLATES.filter((t) =>
        `${t.title} ${t.id} ${TAB_LABEL[t.category] || ''}`.toLowerCase().includes(query),
      );
    }
    return GRAPHICS_TEMPLATES.filter((t) => t.category === activeCategoryTab);
  }, [query, activeCategoryTab]);

  return (
    <section
      className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-3.5 shadow-[0_8px_28px_rgba(15,23,42,0.05)]"
      aria-labelledby={`${baseId}-title`}
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-xl bg-[#2538EB]/10 text-[#2538EB]">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h3 id={`${baseId}-title`} className="text-sm font-bold text-slate-900">
              Grafis &amp; Overlay
            </h3>
            <p className="text-[11px] text-slate-500">Pilih template untuk ditampilkan di layar</p>
          </div>
        </div>
        <FocusPillBar
          activeCategory={activeCategory}
          boulderFocusMode={boulderFocusMode}
          onChangeBoulderFocusMode={onChangeBoulderFocusMode}
          boulderFocusRoute={boulderFocusRoute}
          totalBoulders={totalBoulders}
          onChangeBoulderFocusRoute={onChangeBoulderFocusRoute}
          onNextRotationRoute={onNextRotationRoute}
          onTimerPreset={onTimerPreset}
        />
      </header>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label="Kategori grafis" className="flex flex-wrap gap-0.5 rounded-xl border border-slate-200/80 bg-[#F4F6FA] p-1">
          {GRAPHICS_TABS.map((tab) => {
            const active = !query && tab.id === activeCategoryTab;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  if (query) onChangeSearchQuery?.('');
                  onChangeCategoryTab?.(tab.id);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${FOCUS_RING} ${
                  active
                    ? 'bg-white text-[#2538EB] shadow-sm ring-1 ring-slate-200'
                    : 'text-slate-500 hover:bg-white/70 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <div className="relative w-full sm:w-48">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <label htmlFor={`${baseId}-search`} className="sr-only">
            Cari template
          </label>
          <input
            id={`${baseId}-search`}
            type="search"
            value={searchQuery}
            onChange={(e) => onChangeSearchQuery?.(e.target.value)}
            placeholder="Cari template..."
            className="w-full rounded-xl border border-slate-200/80 bg-[#F4F6FA] py-2 pl-7 pr-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#2538EB] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {visibleTemplates.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] px-3 py-8 text-center text-xs text-slate-500" role="status">
          Tidak ada template yang cocok dengan “{searchQuery}”.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3" aria-label="Template grafis">
          {visibleTemplates.map((tpl) => {
            const selected = tpl.id === selectedTemplateId;
            return (
              <li key={tpl.id}>
                <button
                  type="button"
                  onClick={() => onSelectTemplate?.(tpl)}
                  aria-pressed={selected}
                  className={`group w-full rounded-xl border p-1.5 text-left transition-all ${FOCUS_RING} ${
                    selected
                      ? 'border-[#2538EB] bg-[#2538EB]/[0.06] ring-2 ring-[#2538EB]/25'
                      : 'border-slate-200/80 bg-[#F8FAFC] hover:border-slate-300 hover:bg-white hover:shadow-sm'
                  }`}
                >
                  <div className="relative">
                    <TemplatePreview id={tpl.id} sample={sample} />
                    {selected && (
                      <span className="absolute left-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#2538EB] text-white shadow">
                        <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                      </span>
                    )}
                  </div>
                  <span
                    className={`mt-1.5 block truncate px-0.5 text-[11px] font-medium ${
                      selected ? 'font-bold text-[#2538EB]' : 'text-slate-700 group-hover:text-slate-900'
                    }`}
                  >
                    {tpl.title}
                  </span>
                  {query && (
                    <span className="block px-0.5 text-[10px] text-slate-400">{TAB_LABEL[tpl.category]}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default StudioGraphicsGallery;
