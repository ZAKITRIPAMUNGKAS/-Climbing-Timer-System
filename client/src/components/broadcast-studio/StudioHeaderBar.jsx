import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  BookOpen,
  Check,
  Clapperboard,
  Copy,
  ExternalLink,
  Maximize2,
  Palette,
  Minimize2,
  MoreHorizontal,
  Server,
  User
} from 'lucide-react'

const MAIN_TABS = [
  ['live', 'Live Studio'],
  ['setup', 'Persiapan'],
  ['obs', 'OBS & Replay']
]

const CATEGORIES = [
  ['boulder', 'Boulder'],
  ['speed', 'Speed']
]

const SPEED_ROUNDS = [
  ['qualification', 'Qual'],
  ['finals', 'Final']
]

const BOULDER_FORMATS = [
  ['rotation-single', 'Bergantian'],
  ['concurrent', 'Serentak']
]

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-300'

const STATUS_BADGES = {
  'on-air': {
    label: 'ON AIR',
    cls: 'border-[#DC2626] bg-[#DC2626] text-white',
    dot: 'bg-white motion-safe:animate-pulse'
  },
  rehearsal: {
    label: 'STANDBY',
    cls: 'border-[#2F333B] bg-[#0E0F12] text-zinc-200',
    dot: 'bg-[#16A34A]'
  },
  unknown: {
    label: 'OBS ?',
    cls: 'border-[#D97706]/60 bg-[#D97706]/15 text-amber-300',
    dot: 'bg-[#D97706]'
  },
  setup: {
    label: 'SETUP',
    cls: 'border-[#2F333B] bg-[#0E0F12] text-zinc-300',
    dot: null
  }
}

function ChoicePills({ label, options, value, onChange }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex rounded-md border border-[#242730] bg-[#0C0D10] p-0.5"
    >
      {options.map(([id, text]) => {
        const active = value === id
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange?.(id)}
            className={`min-h-7 whitespace-nowrap rounded border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer ${FOCUS_RING} ${
              active
                ? 'border-[#3C4252] bg-[#272B35] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                : 'border-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
            }`}
          >
            {text}
          </button>
        )
      })}
    </div>
  )
}

function StudioStatusBadge({ studioStatus, recordActive }) {
  const preset = STATUS_BADGES[studioStatus] || STATUS_BADGES.unknown
  return (
    <span
      role="status"
      aria-label={`Status studio: ${preset.label}${recordActive ? ', merekam' : ''}`}
      title={
        studioStatus === 'on-air'
          ? 'OBS sedang live streaming'
          : studioStatus === 'rehearsal'
          ? 'OBS terhubung, stream belum dimulai'
          : 'OBS WebSocket belum terhubung'
      }
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded border px-2 py-1 text-[10px] font-bold tracking-wider ${preset.cls}`}
    >
      {preset.dot && <span aria-hidden="true" className={`size-1.5 rounded-full ${preset.dot}`} />}
      {preset.label}
    </span>
  )
}

export function StudioHeaderBar({
  studioStatus = 'unknown',
  recordActive = false,
  liveClock = '—',
  mainTab = 'live',
  onChangeMainTab,
  socketConnected = false,
  fullStudioMode = false,
  onToggleFullStudio,
  onBackDashboard,
  userLabel = 'Operator',
  activeCategory = 'boulder',
  onChangeCategory,
  competitions = [],
  competitionId = null,
  onChangeCompetition,
  speedRound = 'qualification',
  onChangeSpeedRound,
  boulderFormat = 'rotation-single',
  onChangeBoulderFormat,
  chromaPreview = false,
  onToggleChroma,
  copyStatus = 'idle',
  onCopyStageUrl,
  masterStageUrl = '/overlay/stage',
  onOpenLocalServer,
  onOpenGuide,
  contextStagedDiff = false
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!menuOpen) return undefined
    const onDown = (event) => {
      if (!menuRef.current?.contains(event.target)) setMenuOpen(false)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const isSpeed = activeCategory === 'speed'
  const copied = copyStatus === 'copied'
  const StudioIcon = fullStudioMode ? Minimize2 : Maximize2
  const studioLabel = fullStudioMode ? 'Keluar Full Studio' : 'Full Studio'
  const btnCls = `inline-flex min-h-8 items-center justify-center gap-1.5 rounded-md border border-[#2F333B] bg-[#0E0F12] px-2.5 text-xs font-semibold text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white cursor-pointer ${FOCUS_RING}`
  const menuItemCls = `flex w-full min-h-8 items-center gap-2 rounded-md px-2.5 text-left text-xs font-semibold text-zinc-200 transition-colors hover:bg-zinc-800 cursor-pointer ${FOCUS_RING}`

  return (
    <header className="text-zinc-100 [color-scheme:dark]">
      <div className="rounded-lg border border-[#262932] bg-[#16181D]">
        {/* Baris 1: System Tally, Main Navigation Tabs, Utilities */}
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 px-3 py-1.5">
          {/* Kiri: Navigasi kembali, identitas, dan tally status */}
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              aria-label="Kembali ke dashboard"
              title="Kembali ke dashboard"
              onClick={onBackDashboard}
              className={btnCls}
            >
              <ArrowLeft size={15} aria-hidden="true" />
            </button>
            <img
              src="/logo.jpeg"
              width="28"
              height="28"
              alt=""
              className="size-7 shrink-0 rounded border border-[#2F333B] bg-white object-contain p-0.5"
              onError={({ currentTarget: image }) => {
                image.hidden = true
              }}
            />
            <span className="hidden whitespace-nowrap text-xs font-bold tracking-wider text-zinc-300 sm:inline">
              FPTI
            </span>
            <StudioStatusBadge studioStatus={studioStatus} recordActive={recordActive} />
            {recordActive && (
              <span className="inline-flex items-center rounded border border-[#DC2626] bg-[#DC2626]/20 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-red-200">
                REC
              </span>
            )}
            {studioStatus === 'on-air' && liveClock && liveClock !== '—' && (
              <span className="font-mono text-xs font-bold tabular-nums text-red-300">
                {liveClock}
              </span>
            )}
            {!socketConnected && (
              <span
                role="status"
                className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-[#D97706]/50 bg-[#D97706]/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300"
              >
                <span aria-hidden="true" className="size-1.5 rounded-full bg-[#D97706] motion-safe:animate-pulse" />
                Menghubungkan…
              </span>
            )}
          </div>

          {/* Tengah: 3 Tab Switcher Console */}
          <nav aria-label="Navigasi broadcast studio" className="flex items-center gap-1 rounded-md border border-[#242730] bg-[#0C0D10] p-0.5">
            {MAIN_TABS.map(([id, label]) => {
              const active = mainTab === id
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onChangeMainTab?.(id)}
                  className={`min-h-8 rounded border px-3 text-xs font-semibold transition-colors cursor-pointer ${FOCUS_RING} ${
                    active
                      ? 'border-[#3C4252] bg-[#272B35] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                      : 'border-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                  }`}
                >
                  {label}
                </button>
              )
            })}
            <Link
              to="/dashboard/broadcast-luts"
              target="_blank"
              rel="noopener"
              className={`inline-flex min-h-8 items-center gap-1.5 rounded border border-amber-500/40 bg-amber-500/10 px-2.5 text-xs font-semibold text-amber-200 transition-colors hover:border-amber-400 hover:text-white ${FOCUS_RING}`}
              title="Buka halaman Color Grading & LUTs Kamera"
            >
              <Palette size={13} aria-hidden="true" />
              <span className="hidden sm:inline">LUTs</span>
            </Link>
          </nav>

          {/* Kanan: Copy URL OBS + Menu + User */}
          <div className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onCopyStageUrl}
              title="Salin URL Browser Source untuk OBS"
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-bold transition-colors cursor-pointer ${FOCUS_RING} ${
                copied
                  ? 'border-[#16A34A] bg-[#16A34A]/20 text-emerald-300'
                  : 'border-zinc-600 bg-zinc-800 text-zinc-100 hover:bg-zinc-700'
              }`}
            >
              {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
              <span aria-live="polite">{copied ? 'Tersalin' : 'Copy URL OBS'}</span>
            </button>

            <div ref={menuRef} className="relative">
              <button
                type="button"
                aria-label="Menu lainnya"
                title="Menu lainnya"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
                className={btnCls}
              >
                <MoreHorizontal size={15} aria-hidden="true" />
              </button>
              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Menu lainnya"
                  className="absolute right-0 top-full z-50 mt-1.5 w-56 space-y-0.5 rounded-lg border border-[#2F333B] bg-[#181A1E] p-1.5 text-zinc-100 shadow-2xl"
                >
                  <Link
                    role="menuitem"
                    to="/dashboard/broadcast-intro"
                    target="_blank"
                    rel="noopener"
                    onClick={() => setMenuOpen(false)}
                    className={menuItemCls}
                  >
                    <Clapperboard size={14} aria-hidden="true" /> Pengaturan Intro ↗
                  </Link>
                  {onOpenLocalServer && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false)
                        onOpenLocalServer()
                      }}
                      className={menuItemCls}
                    >
                      <Server size={14} aria-hidden="true" /> Server Lokal (Anti-Lag)
                    </button>
                  )}
                  <a
                    role="menuitem"
                    href={masterStageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMenuOpen(false)}
                    className={menuItemCls}
                  >
                    <ExternalLink size={14} aria-hidden="true" /> Buka Stage ↗
                  </a>
                  <label className={menuItemCls}>
                    <input
                      type="checkbox"
                      checked={Boolean(chromaPreview)}
                      onChange={(event) => onToggleChroma?.(event.target.checked)}
                      className={`size-3.5 accent-zinc-100 ${FOCUS_RING}`}
                    />
                    Chroma Key
                  </label>
                  <button
                    type="button"
                    role="menuitem"
                    aria-pressed={Boolean(fullStudioMode)}
                    onClick={() => {
                      setMenuOpen(false)
                      onToggleFullStudio?.()
                    }}
                    className={menuItemCls}
                  >
                    <StudioIcon size={14} aria-hidden="true" /> {studioLabel}
                  </button>
                  {onOpenGuide && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false)
                        onOpenGuide()
                      }}
                      className={menuItemCls}
                    >
                      <BookOpen size={14} aria-hidden="true" /> Panduan &amp; Hotkey
                    </button>
                  )}
                </div>
              )}
            </div>

            <span
              className="hidden sm:inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-[#2F333B] bg-[#0E0F12] text-zinc-300"
              title={userLabel || 'Operator'}
              aria-label={`Pengguna: ${userLabel || 'Operator'}`}
            >
              <User size={14} aria-hidden="true" />
            </span>
          </div>
        </div>

        {/* Baris 2: Konteks Lomba & Indikator Staged Context */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#22252D] bg-[#121418] px-3 py-1.5">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span className="hidden text-[10px] font-bold uppercase tracking-wider text-zinc-500 sm:inline">
              Event
            </span>
            <ChoicePills
              label="Kategori lomba"
              options={CATEGORIES}
              value={activeCategory}
              onChange={onChangeCategory}
            />

            <select
              id="studio-competition-select"
              aria-label="Pilih kompetisi siaran"
              value={competitionId ?? ''}
              onChange={(event) => onChangeCompetition?.(event.target.value === '' ? null : Number(event.target.value))}
              className={`min-h-8 max-w-[240px] truncate rounded-md border border-[#2F333B] bg-[#0E0F12] px-2.5 py-1 text-xs font-semibold text-zinc-100 ${FOCUS_RING}`}
            >
              <option value="">Otomatis (Event Aktif)</option>
              {competitions.map(({ id, name, status }) => (
                <option key={id} value={id}>
                  {status ? `${name} · ${status}` : name}
                </option>
              ))}
            </select>

            <ChoicePills
              label={isSpeed ? 'Babak kecepatan' : 'Format boulder'}
              options={isSpeed ? SPEED_ROUNDS : BOULDER_FORMATS}
              value={isSpeed ? speedRound : boulderFormat}
              onChange={isSpeed ? onChangeSpeedRound : onChangeBoulderFormat}
            />
          </div>

          {contextStagedDiff && (
            <span className="inline-flex items-center gap-1 rounded border border-[#16A34A] bg-[#16A34A]/15 px-2 py-0.5 text-[10px] font-bold tracking-wider text-emerald-300">
              PVW · belum di-Take
            </span>
          )}
        </div>
      </div>
    </header>
  )
}

export default StudioHeaderBar
