import React from 'react'
import { ArrowLeft, Check, Copy, ExternalLink, Maximize2, Minimize2, Server, Settings, SlidersHorizontal, Tv, User } from 'lucide-react'

const mainViews = [
  ['studio', 'Studio'], ['graphics', 'Graphics'], ['assets', 'Assets'], ['playlist', 'Playlist'],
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
          onClick={() => onChange(id)}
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

export function StudioHeaderBar({
  operatorMode = 'simple', onChangeOperatorMode, onOpenSetupWizard, onOpenLocalServer, hideContextBar = false, lightTheme = false,
  mainView, onChangeMainView, socketConnected, obsConnected, currentObsScene,
  fullStudioMode, onToggleFullStudio, onOpenSettings, onBackDashboard, userLabel,
  branding, activeCategory, onChangeCategory, competitions = [], competitionId,
  onChangeCompetition, speedRound, onChangeSpeedRound, boulderFormat,
  onChangeBoulderFormat, chromaPreview, onToggleChroma, copyStatus, onCopyStageUrl, masterStageUrl,
}) {
  const isSpeed = activeCategory === 'speed'
  const copied = copyStatus === 'copied'
  const StudioIcon = fullStudioMode ? Minimize2 : Maximize2
  const studioLabel = fullStudioMode ? 'Keluar Full Studio' : 'Full Studio'

  const barBtn = lightTheme
    ? `inline-flex min-h-8 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 ${focusRing}`
    : `${control} ${neutral}`

  return (
    <header className={lightTheme ? 'text-slate-900 [color-scheme:light]' : 'text-slate-100 [color-scheme:dark]'}>
      <div className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 ${
        lightTheme
          ? 'rounded-2xl border border-slate-200/80 bg-white/95 shadow-[0_4px_16px_rgba(15,23,42,0.04)]'
          : 'border-b border-white/[0.08] bg-[#0B111E]'
      }`}>
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <button type="button" aria-label="Kembali ke dashboard" title="Kembali ke dashboard" onClick={onBackDashboard} className={barBtn}>
            <ArrowLeft size={15} aria-hidden="true" />
          </button>
          <img
            src="/logo.jpeg" width="32" height="32" alt="" className="size-8 shrink-0 rounded-md object-contain"
            onError={({ currentTarget: image }) => {
              if (image.getAttribute('src') === '/logo.jpeg') image.hidden = true
              else image.src = '/logo.jpeg'
            }}
          />
          <span className={`text-[11px] font-bold tracking-wider ${lightTheme ? 'text-slate-500' : 'text-slate-300'}`}>FPTI KARANGANYAR</span>
          <span aria-hidden="true" className={`h-5 w-px ${lightTheme ? 'bg-slate-200' : 'bg-white/15'}`} />
          <h1 className="text-sm font-bold">Broadcast Studio</h1>
          <span className={`whitespace-nowrap rounded-md border px-1.5 py-1 text-[10px] font-bold tracking-wider ${
            lightTheme
              ? 'border-blue-200 bg-blue-50 text-[#2538EB]'
              : 'border-red-500/40 bg-red-500/15 text-red-300'
          }`}>
            {lightTheme ? 'SETUP MODE' : 'LIVE CONTROL'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Mode antarmuka" className={`inline-flex rounded-lg border p-0.5 ${
            lightTheme ? 'border-slate-200 bg-slate-100' : 'border-white/15 bg-[#070B14]'
          }`}>
            {[['simple', 'Simple'], ['advance', 'Advance']].map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={operatorMode === id}
                onClick={() => onChangeOperatorMode?.(id)}
                className={`min-h-7 rounded-md px-3 text-xs font-bold transition-colors cursor-pointer ${focusRing} ${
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

          {onOpenSetupWizard && !lightTheme && (
            <button type="button" onClick={onOpenSetupWizard} className={barBtn}>
              <SlidersHorizontal size={14} aria-hidden="true" />
              Setup Awal
            </button>
          )}
          {onOpenLocalServer && (
            <button
              type="button"
              onClick={onOpenLocalServer}
              title="Jalankan atau hubungkan ke Server Lokal (Anti-Lag)"
              className={barBtn}
            >
              <Server size={14} aria-hidden="true" />
              Server Lokal
            </button>
          )}

          {operatorMode === 'advance' && (
            <nav aria-label="Tampilan broadcast" className="flex flex-wrap items-center gap-1">
              {mainViews.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-current={mainView === id ? 'page' : undefined}
                  onClick={() => onChangeMainView(id)}
                  className={`min-h-8 rounded-lg border px-3 text-xs font-semibold transition-colors ${focusRing} ${
                    mainView === id ? selected : 'border-transparent text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>
          )}
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span role="status" className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-1.5 text-[11px] font-semibold ${
            lightTheme
              ? 'border-slate-200 bg-slate-50 text-slate-700'
              : 'border-white/10 bg-[#070B14] text-slate-200'
          }`}>
            <span aria-hidden="true" className={`size-1.5 rounded-full ${socketConnected ? 'bg-[#10B981] shadow-[0_0_8px_#10B981]' : 'bg-amber-400'}`} />
            {socketConnected ? 'Studio Ready' : 'Menghubungkan...'}
          </span>
          {obsConnected && (
            <span className={`inline-flex min-w-0 max-w-40 items-center gap-1.5 rounded-md border px-2 py-1.5 text-[11px] ${
              lightTheme ? 'border-slate-200 text-slate-600' : 'border-white/10 text-slate-300'
            }`} title={currentObsScene || 'OBS terhubung'}>
              <Tv size={13} className="shrink-0 text-slate-400" aria-hidden="true" />
              <span className="truncate">OBS{currentObsScene ? ` · ${currentObsScene}` : ''}</span>
            </span>
          )}
          <button type="button" aria-label="Pengaturan studio" title="Pengaturan studio" onClick={onOpenSettings} className={barBtn}>
            <Settings size={15} aria-hidden="true" />
          </button>
          <button type="button" aria-label="Full Studio" aria-pressed={fullStudioMode} title={studioLabel} onClick={onToggleFullStudio} className={fullStudioMode ? `${control} ${selected}` : barBtn}>
            <StudioIcon size={14} aria-hidden="true" />
          </button>
          <span className={`inline-flex min-w-0 max-w-32 items-center gap-1.5 rounded-md border px-2 py-1.5 text-[11px] font-semibold ${
            lightTheme ? 'border-slate-200 bg-slate-50 text-slate-700' : 'border-white/10 bg-[#101828] text-slate-300'
          }`} title={userLabel || 'Operator'}>
            <User size={13} className="shrink-0 text-slate-400" aria-hidden="true" />
            <span className="truncate">{userLabel || 'Operator'}</span>
          </span>
        </div>
      </div>

      {!hideContextBar && (
      <div className={`mt-2.5 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2 ${
        lightTheme
          ? 'border-slate-200/80 bg-white/95 shadow-[0_4px_16px_rgba(15,23,42,0.04)]'
          : 'border-white/[0.07] bg-[#0E1626]'
      }`}>
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <span aria-hidden="true" className="h-4 w-1 shrink-0 -skew-x-12 rounded-sm bg-[#E11D23]" />
            <p className={`min-w-0 break-words text-xs font-bold leading-tight ${lightTheme ? 'text-slate-900' : 'text-white'}`}>
              {branding?.eventTitle || 'Sirkuit Panjat Tebing Solo Raya 2026'}
            </p>
          </div>
          <ChoicePills label="Kategori lomba" options={categories} value={activeCategory} onChange={onChangeCategory} lightTheme={lightTheme} />
          <select
            aria-label="Pilih kompetisi siaran"
            value={competitionId ?? ''}
            onChange={(event) => onChangeCompetition(event.target.value === '' ? null : Number(event.target.value))}
            className={`min-h-8 min-w-0 max-w-full rounded-lg border py-1 pl-2.5 pr-2 text-xs sm:max-w-52 ${focusRing} ${
              lightTheme ? 'border-slate-200 bg-[#F4F6FA] text-slate-900 font-medium' : 'border-white/15 bg-[#070B14] text-slate-100'
            }`}
          >
            <option value="">Otomatis (Event Aktif)</option>
            {competitions.map(({ id, name, status }) => (
              <option key={id} value={id}>{status ? `${name} · ${status}` : name}</option>
            ))}
          </select>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className={`text-xs ${lightTheme ? 'text-slate-500' : 'text-slate-400'}`}>{branding?.eventSubtitle || 'Venue Boulder FPTI Karanganyar'}</span>
          <ChoicePills
            label={isSpeed ? 'Babak kecepatan' : 'Format boulder'}
            options={isSpeed ? speedRounds : boulderFormats}
            value={isSpeed ? speedRound : boulderFormat}
            onChange={isSpeed ? onChangeSpeedRound : onChangeBoulderFormat}
            lightTheme={lightTheme}
          />
          <label className={`${barBtn} cursor-pointer focus-within:border-[#2538EB]`}>
            <input type="checkbox" checked={chromaPreview} onChange={(event) => onToggleChroma(event.target.checked)} className={`size-3.5 accent-[#2538EB] ${focusRing}`} />
            Chroma
          </label>
          <button type="button" onClick={onCopyStageUrl} className={barBtn}>
            {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
            <span aria-live="polite">{copied ? 'URL Disalin' : ['failed', 'error'].includes(copyStatus) ? 'Gagal Menyalin' : 'Copy Stage URL'}</span>
          </button>
          <a href={masterStageUrl} target="_blank" rel="noopener noreferrer" className={barBtn}>
            <ExternalLink size={14} aria-hidden="true" /> Buka Stage
          </a>
        </div>
      </div>
      )}
    </header>
  )
}

export default StudioHeaderBar
