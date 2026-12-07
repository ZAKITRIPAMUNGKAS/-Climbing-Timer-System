import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Check, ChevronDown, Clapperboard, Copy, ExternalLink, Maximize2, Minimize2, MoreHorizontal, Server, SlidersHorizontal, User } from 'lucide-react'

const mainViews = [
  ['studio', 'Studio'], ['assets', 'Assets'], ['playlist', 'OBS'],
]
const categories = [['speed', 'Kecepatan'], ['boulder', 'Boulder']]
const speedRounds = [['qualification', 'Qual'], ['finals', 'Finals']]
const boulderFormats = [['rotation-single', 'Bergantian'], ['concurrent', 'Serentak']]
const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#167BFF]'
const control = `inline-flex min-h-8 items-center justify-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold transition-colors hover:border-white/25 hover:text-white ${focusRing}`
const neutral = 'border-white/10 bg-[#101828] text-slate-200'
const selected = 'border-[#167BFF]/60 bg-[#162747] text-white shadow-[0_0_12px_rgba(22,123,255,0.16)]'

function ChoicePills({ label, options, value, onChange, lightTheme = false }) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`inline-flex rounded-lg border p-0.5 ${
        lightTheme ? 'border-slate-200 bg-slate-100' : 'border-white/[0.08] bg-[#070B14]'
      }`}
    >
      {options.map(([id, text]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange?.(id)}
          className={`min-h-7 whitespace-nowrap rounded-md border px-2 text-[11px] font-semibold transition-colors cursor-pointer ${focusRing} ${
            value === id
              ? lightTheme
                ? 'border-[#2538EB] bg-[#2538EB] text-white shadow-xs'
                : selected
              : lightTheme
              ? 'border-transparent text-slate-500 hover:text-slate-900'
              : 'border-transparent text-slate-400 hover:bg-white/5 hover:text-white'
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

const STATUS_BADGES = {
  setup: {
    label: 'SETUP',
    light: 'border-blue-200 bg-blue-50 text-[#2538EB]',
    dark: 'border-sky-500/40 bg-slate-800 text-sky-300',
    dot: null,
  },
  rehearsal: {
    label: 'REHEARSAL',
    light: 'border-amber-300 bg-amber-50 text-amber-800',
    dark: 'border-amber-400/50 bg-amber-400/15 text-amber-300',
    dot: 'bg-amber-500',
  },
  unknown: {
    label: 'OBS ?',
    light: 'border-amber-300 bg-amber-50 text-amber-800',
    dark: 'border-amber-400/50 bg-amber-400/15 text-amber-300',
    dot: 'bg-amber-500',
  },
  'on-air': {
    label: 'ON AIR',
    light: 'border-red-600 bg-red-600 text-white shadow-[0_0_12px_rgba(225,29,35,0.35)]',
    dark: 'border-red-600 bg-red-600 text-white shadow-[0_0_14px_rgba(225,29,35,0.45)]',
    dot: 'bg-white motion-safe:animate-pulse',
  },
}

function StudioStatusBadge({ studioStatus, lightTheme, recordActive }) {
  const preset = STATUS_BADGES[studioStatus] || STATUS_BADGES.unknown
  const label = preset.label
  const tone = lightTheme ? preset.light : preset.dark
  return (
    <span
      role="status"
      aria-label={`Status studio: ${label}${recordActive ? ', merekam' : ''}`}
      title={recordActive ? 'Sedang merekam' : undefined}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-1.5 py-1 text-[10px] font-bold tracking-wider ${tone}`}
    >
      {preset.dot && <span aria-hidden="true" className={`size-1.5 rounded-full ${preset.dot}`} />}
      {label}
    </span>
  )
}

function usePopover() {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const onDown = (event) => { if (!ref.current?.contains(event.target)) setOpen(false) }
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  return { open, setOpen, ref }
}

export function StudioHeaderBar({
  studioStatus, recordActive = false,
  operatorMode = 'simple', onChangeOperatorMode, onOpenSetupWizard, onOpenLocalServer, hideContextBar = false, lightTheme = false,
  mainView, onChangeMainView, socketConnected, fullStudioMode, onToggleFullStudio, onBackDashboard, userLabel,
  branding, activeCategory, onChangeCategory, competitions = [], competitionId,
  onChangeCompetition, speedRound, onChangeSpeedRound, boulderFormat,
  onChangeBoulderFormat, chromaPreview, onToggleChroma, copyStatus, onCopyStageUrl, masterStageUrl,
}) {
  const isSpeed = activeCategory === 'speed'
  const copied = copyStatus === 'copied'
  const StudioIcon = fullStudioMode ? Minimize2 : Maximize2
  const studioLabel = fullStudioMode ? 'Keluar Full Studio' : 'Full Studio'
  const context = usePopover()
  const menu = usePopover()

  const barBtn = lightTheme
    ? `inline-flex min-h-8 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 ${focusRing}`
    : `${control} ${neutral}`
  const popPanel = `absolute right-0 top-full z-50 mt-1.5 rounded-xl border p-2 shadow-xl ${
    lightTheme ? 'border-slate-200 bg-white text-slate-900' : 'border-slate-700 bg-[#0B111E] text-slate-100'
  }`
  const itemCls = `flex w-full min-h-8 items-center gap-2 rounded-md px-2.5 text-left text-xs font-semibold transition-colors ${focusRing} ${
    lightTheme ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-200 hover:bg-white/10'
  }`
  const labelCls = `mb-1 block text-[10px] font-bold uppercase tracking-wider ${lightTheme ? 'text-slate-500' : 'text-slate-400'}`
  const closeThen = (fn) => () => { menu.setOpen(false); fn?.() }
  const competitionName = competitions.find(({ id }) => id === competitionId)?.name

  return (
    <header className={lightTheme ? 'text-slate-900 [color-scheme:light]' : 'text-slate-100 [color-scheme:dark]'}>
      <div className={`flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-1 ${
        lightTheme
          ? 'rounded-2xl border border-slate-200/80 bg-white/95 shadow-[0_4px_16px_rgba(15,23,42,0.04)]'
          : 'rounded-2xl border border-slate-800 bg-[#0B111E] text-slate-100 shadow-[0_4px_16px_rgba(0,0,0,0.35)]'
      }`}>
        <div className="flex min-w-0 items-center gap-2">
          <button type="button" aria-label="Kembali ke dashboard" title="Kembali ke dashboard" onClick={onBackDashboard} className={barBtn}>
            <ArrowLeft size={15} aria-hidden="true" />
          </button>
          <img
            src="/logo.jpeg" width="28" height="28" alt="" className="size-7 shrink-0 rounded-md object-contain"
            onError={({ currentTarget: image }) => {
              if (image.getAttribute('src') === '/logo.jpeg') image.hidden = true
              else image.src = '/logo.jpeg'
            }}
          />
          <span className={`hidden whitespace-nowrap text-[11px] font-bold tracking-wider sm:inline ${lightTheme ? 'text-slate-500' : 'text-slate-300'}`}>FPTI</span>
          <StudioStatusBadge studioStatus={studioStatus} lightTheme={lightTheme} recordActive={recordActive} />
          {!socketConnected && (
            <span role="status" className="inline-flex items-center gap-1 whitespace-nowrap text-[10px] font-semibold text-amber-500">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-amber-400" /> Menghubungkan…
            </span>
          )}
        </div>

        {operatorMode === 'advance' && (
          <nav aria-label="Tampilan broadcast" className="flex items-center gap-1">
            {mainViews.map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-current={mainView === id ? 'page' : undefined}
                onClick={() => onChangeMainView?.(id)}
                className={`min-h-8 rounded-lg border px-3 text-xs font-semibold transition-colors ${focusRing} ${
                  mainView === id
                    ? selected
                    : lightTheme ? 'border-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-900' : 'border-transparent text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>
        )}

        <div className="flex min-w-0 items-center gap-1.5">
          {!hideContextBar && (
            <div ref={context.ref} className="relative">
              <button
                type="button"
                aria-haspopup="dialog"
                aria-expanded={context.open}
                onClick={() => context.setOpen((v) => !v)}
                title={competitionName || branding?.eventTitle || 'Konteks Lomba'}
                className={`${barBtn} max-w-48`}
              >
                <span className="truncate">Konteks Lomba</span>
                <ChevronDown size={13} aria-hidden="true" />
              </button>
              {context.open && (
                <div role="dialog" aria-label="Konteks Lomba" className={`${popPanel} w-72 space-y-2.5 p-3`}>
                  <p className="text-xs font-bold leading-tight">{branding?.eventTitle || 'Sirkuit Panjat Tebing Solo Raya 2026'}</p>
                  <div>
                    <span className={labelCls}>Kategori</span>
                    <ChoicePills label="Kategori lomba" options={categories} value={activeCategory} onChange={onChangeCategory} lightTheme={lightTheme} />
                  </div>
                  <div>
                    <label htmlFor="studio-competition-select" className={labelCls}>Kompetisi</label>
                    <select
                      id="studio-competition-select"
                      aria-label="Pilih kompetisi siaran"
                      value={competitionId ?? ''}
                      onChange={(event) => onChangeCompetition?.(event.target.value === '' ? null : Number(event.target.value))}
                      className={`min-h-8 w-full rounded-lg border py-1 pl-2.5 pr-2 text-xs ${focusRing} ${
                        lightTheme ? 'border-slate-200 bg-[#F4F6FA] text-slate-900 font-medium' : 'border-white/15 bg-[#070B14] text-slate-100'
                      }`}
                    >
                      <option value="">Otomatis (Event Aktif)</option>
                      {competitions.map(({ id, name, status }) => (
                        <option key={id} value={id}>{status ? `${name} · ${status}` : name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <span className={labelCls}>{isSpeed ? 'Babak' : 'Format'}</span>
                    <ChoicePills
                      label={isSpeed ? 'Babak kecepatan' : 'Format boulder'}
                      options={isSpeed ? speedRounds : boulderFormats}
                      value={isSpeed ? speedRound : boulderFormat}
                      onChange={isSpeed ? onChangeSpeedRound : onChangeBoulderFormat}
                      lightTheme={lightTheme}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div role="group" aria-label="Mode antarmuka" className={`inline-flex rounded-lg border p-0.5 ${
            lightTheme ? 'border-slate-200 bg-slate-100' : 'border-white/15 bg-[#070B14]'
          }`}>
            {[['simple', 'Simple'], ['advance', 'Advance']].map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={operatorMode === id}
                onClick={() => onChangeOperatorMode?.(id)}
                className={`min-h-7 rounded-md px-2.5 text-xs font-bold transition-colors cursor-pointer ${focusRing} ${
                  operatorMode === id
                    ? id === 'simple'
                      ? lightTheme ? 'bg-[#2538EB] text-white shadow-sm' : 'bg-[#10B981] text-slate-950'
                      : 'bg-[#167BFF] text-white'
                    : lightTheme ? 'text-slate-500 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div ref={menu.ref} className="relative">
            <button type="button" aria-label="Menu lainnya" title="Menu lainnya" aria-haspopup="menu" aria-expanded={menu.open} onClick={() => menu.setOpen((v) => !v)} className={barBtn}>
              <MoreHorizontal size={15} aria-hidden="true" />
            </button>
            {menu.open && (
              <div role="menu" aria-label="Menu lainnya" className={`${popPanel} w-56`}>
                <Link role="menuitem" to="/dashboard/broadcast-intro" target="_blank" rel="noopener" onClick={() => menu.setOpen(false)} className={itemCls}>
                  <Clapperboard size={14} aria-hidden="true" /> Pengaturan Intro
                </Link>
                {onOpenSetupWizard && !lightTheme && (
                  <button type="button" role="menuitem" onClick={closeThen(onOpenSetupWizard)} className={itemCls}>
                    <SlidersHorizontal size={14} aria-hidden="true" /> Setup Awal
                  </button>
                )}
                {onOpenLocalServer && (
                  <button type="button" role="menuitem" onClick={closeThen(onOpenLocalServer)} className={itemCls} title="Jalankan atau hubungkan ke Server Lokal (Anti-Lag)">
                    <Server size={14} aria-hidden="true" /> Server Lokal
                  </button>
                )}
                <label className={`${itemCls} cursor-pointer`}>
                  <input type="checkbox" checked={Boolean(chromaPreview)} onChange={(event) => onToggleChroma?.(event.target.checked)} className={`size-3.5 accent-[#2538EB] ${focusRing}`} />
                  Chroma
                </label>
                <button type="button" role="menuitem" onClick={onCopyStageUrl} className={itemCls}>
                  {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                  <span aria-live="polite">{copied ? 'URL Disalin' : ['failed', 'error'].includes(copyStatus) ? 'Gagal Menyalin' : 'Copy Stage URL'}</span>
                </button>
                <a role="menuitem" href={masterStageUrl} target="_blank" rel="noopener noreferrer" onClick={() => menu.setOpen(false)} className={itemCls}>
                  <ExternalLink size={14} aria-hidden="true" /> Buka Stage
                </a>
                <button type="button" role="menuitem" aria-pressed={Boolean(fullStudioMode)} onClick={closeThen(onToggleFullStudio)} className={itemCls}>
                  <StudioIcon size={14} aria-hidden="true" /> {studioLabel}
                </button>
              </div>
            )}
          </div>

          <span
            className={`inline-flex size-8 shrink-0 items-center justify-center rounded-md border ${
              lightTheme ? 'border-slate-200 bg-slate-50 text-slate-500' : 'border-white/10 bg-[#101828] text-slate-300'
            }`}
            title={userLabel || 'Operator'}
            aria-label={`Pengguna: ${userLabel || 'Operator'}`}
          >
            <User size={14} aria-hidden="true" />
          </span>
        </div>
      </div>
    </header>
  )
}

export default StudioHeaderBar
