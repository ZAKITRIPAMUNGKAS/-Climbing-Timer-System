import React from 'react'
import { CircleStop, Headphones, LoaderCircle, Mic, Radio, Video, Volume2 } from 'lucide-react'

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-300'

export function StudioRightSidebar({
  obsConnected = false,
  obsConnecting = false,
  outputUnknown = false,
  streamActive = false,
  recordActive = false,
  streamPending = false,
  recordPending = false,
  onToggleStream,
  onToggleRecord,
  obsAudio = null,
  localAudio = null,
  obsActionError = '',
  replayBufferActive = false,
  replayPending = false,
  onSaveReplayClip,
  obsFeedback = ''
}) {
  const online = obsConnected && !outputUnknown
  const state = obsConnecting
    ? 'Menghubungkan OBS'
    : !obsConnected
    ? 'OBS terputus'
    : outputUnknown
    ? 'Status output belum diketahui'
    : 'OBS terhubung'

  return (
    <aside
      className="flex flex-col gap-2 self-start rounded-lg border border-[#2A2D34] bg-[#181A1E] p-3 text-zinc-100"
      aria-label="Status dan kontrol OBS"
    >
      <div className="space-y-2">
        <header className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={`size-2 shrink-0 rounded-full ${
                online ? 'bg-[#16A34A]' : obsConnecting ? 'animate-pulse bg-[#D97706]' : 'bg-zinc-500'
              }`}
              aria-hidden="true"
            />
            <span className="truncate text-xs font-bold text-zinc-100" role="status">
              {state}
            </span>
          </div>
        </header>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (streamActive && !window.confirm('Hentikan siaran langsung?')) return
              onToggleStream?.()
            }}
            disabled={!online || streamPending}
            aria-pressed={streamActive}
            className={`inline-flex min-h-9 items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500 cursor-pointer ${FOCUS_RING} ${
              streamActive ? 'bg-[#DC2626] hover:bg-red-500' : 'bg-[#16A34A] hover:bg-emerald-500'
            }`}
          >
            {streamPending ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : streamActive ? (
              <CircleStop className="size-4" aria-hidden="true" />
            ) : (
              <Radio className="size-4" aria-hidden="true" />
            )}
            {streamPending ? 'Menunggu…' : streamActive ? 'Hentikan siaran' : 'Mulai siaran'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (recordActive && !window.confirm('Hentikan rekaman?')) return
              onToggleRecord?.()
            }}
            disabled={!online || recordPending}
            aria-pressed={recordActive}
            className={`inline-flex min-h-9 items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:border-[#2A2D34] disabled:bg-[#0E0F12] disabled:text-zinc-500 cursor-pointer ${FOCUS_RING} ${
              recordActive
                ? 'border-[#DC2626] bg-[#DC2626]/20 text-red-200 hover:bg-[#DC2626]/30'
                : 'border-[#2F333B] bg-[#0E0F12] text-zinc-200 hover:border-zinc-500'
            }`}
          >
            {recordPending ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Video className="size-4" aria-hidden="true" />
            )}
            {recordPending ? 'Menunggu…' : recordActive ? 'Hentikan rekaman' : 'Mulai rekaman'}
          </button>
        </div>

        <button
          type="button"
          onClick={onSaveReplayClip}
          disabled={!online || !replayBufferActive || replayPending || !onSaveReplayClip}
          className={`flex min-h-9 w-full items-center justify-center gap-2 rounded-md border border-[#2F333B] bg-[#0E0F12] px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-zinc-500 disabled:cursor-not-allowed disabled:border-[#2A2D34] disabled:bg-[#0E0F12] disabled:text-zinc-500 cursor-pointer ${FOCUS_RING}`}
        >
          {replayPending && <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />}
          {replayPending ? 'Menyimpan klip…' : 'Simpan klip replay'}
        </button>
      </div>
      {(obsActionError || obsFeedback) && (
        <p className={`text-xs ${obsActionError ? 'text-red-300' : 'text-emerald-300'}`} role={obsActionError ? 'alert' : 'status'}>
          {obsActionError || obsFeedback}
        </p>
      )}
      {!online && (
        <p className="text-[11px] leading-snug text-zinc-400">Kontrol output aktif setelah OBS terhubung.</p>
      )}
      {obsAudio && (
        <StudioObsAudio compact inputs={obsAudio.inputs} changeInput={obsAudio.changeInput} error={obsAudio.error} connected={obsConnected} />
      )}
      {localAudio && (
        <StudioWebAudioMonitor compact {...localAudio} />
      )}
    </aside>
  )
}

export function StudioObsAudio({ inputs = [], changeInput, error = '', connected = false, compact = false }) {
  return (
    <section
      className={
        compact
          ? 'space-y-2 border-t border-[#2A2D34] pt-2.5'
          : 'space-y-3 rounded-lg border border-[#2A2D34] bg-[#181A1E] p-4 text-zinc-100'
      }
      aria-label="Audio OBS"
    >
      <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-200">
        <Volume2 className="size-4 text-zinc-300" aria-hidden="true" />
        Mixer Audio OBS
      </h2>
      {error && (
        <p className="text-xs text-red-300" role="alert">
          {error}
        </p>
      )}
      {!connected ? (
        <p className="text-xs text-zinc-400">Hubungkan OBS WebSocket untuk mengatur volume sumber audio OBS.</p>
      ) : inputs.length === 0 ? (
        <p className="text-xs text-zinc-400">Tidak ada input audio OBS yang terdeteksi.</p>
      ) : (
        <ul className="space-y-2.5">
          {inputs.map((input) => {
            const meterPct = input.muted || input.meterDb == null ? 0 : Math.max(0, Math.min(100, ((input.meterDb + 60) / 60) * 100))
            const meterColor = input.meterDb != null && input.meterDb >= -3
              ? 'bg-[#DC2626]'
              : input.meterDb != null && input.meterDb >= -12
              ? 'bg-[#D97706]'
              : 'bg-[#16A34A]'
            const meterLabel = input.muted ? 'MUTE' : input.meterDb == null ? '-∞ dB' : `${input.meterDb.toFixed(1)} dB`
            return (
              <li key={input.name} className="space-y-1.5 rounded-md border border-[#2A2D34] bg-[#0E0F12] p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-xs font-semibold text-zinc-100">{input.name}</span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {input.clipping && !input.muted && (
                      <span className="rounded-sm bg-[#DC2626] px-1 py-0.5 font-mono text-[9px] font-black text-white">
                        CLIP
                      </span>
                    )}
                    <span className="font-mono text-[10px] tabular-nums text-zinc-400">{meterLabel}</span>
                    <button
                      type="button"
                      onClick={() => changeInput?.(input.name, !input.muted)}
                      disabled={!connected}
                      aria-pressed={input.muted}
                      className={`rounded border px-2 py-0.5 text-[11px] font-bold transition-colors disabled:opacity-50 cursor-pointer ${FOCUS_RING} ${
                        input.muted
                          ? 'border-[#DC2626] bg-[#DC2626]/20 text-red-200'
                          : 'border-[#2F333B] bg-[#181A1E] text-zinc-200 hover:border-zinc-500'
                      }`}
                    >
                      {input.muted ? 'Dibisukan' : 'Bisukan'}
                    </button>
                  </div>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-sm bg-[#1F2228]" aria-hidden="true">
                  <div className={`h-full transition-[width] duration-75 ${meterColor}`} style={{ width: `${meterPct}%` }} />
                </div>
                <label className="flex items-center gap-2 text-[11px] text-zinc-400">
                  <span className="sr-only">Volume {input.name}</span>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={input.volume}
                    disabled={!connected}
                    onChange={(event) => changeInput?.(input.name, Number(event.target.value))}
                    className={`min-w-0 flex-1 accent-zinc-200 ${FOCUS_RING}`}
                  />
                  <span className="w-11 text-right font-mono tabular-nums text-zinc-200">
                    {Math.round(input.volume * 100)}%
                  </span>
                </label>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export function StudioWebAudioMonitor({
  inputDevices = [],
  outputDevices = [],
  selectedInputId = '',
  selectedOutputId = '',
  active = false,
  monitoring = false,
  muted = false,
  volume = 1,
  meterDb = null,
  clipping = false,
  error = '',
  sinkSupported = false,
  startInput,
  stopInput,
  toggleMonitoring,
  changeVolume,
  toggleMute,
  selectInputDevice,
  selectOutputDevice,
  compact = false
}) {
  const meterPct = muted || meterDb == null ? 0 : Math.max(0, Math.min(100, ((meterDb + 60) / 60) * 100))
  const meterColor = meterDb != null && meterDb >= -3
    ? 'bg-[#DC2626]'
    : meterDb != null && meterDb >= -12
    ? 'bg-[#D97706]'
    : 'bg-[#16A34A]'
  const meterLabel = !active ? 'OFF' : muted ? 'MUTE' : meterDb == null ? '-∞ dB' : `${meterDb.toFixed(1)} dB`

  return (
    <section
      className={
        compact
          ? 'space-y-2 border-t border-[#2A2D34] pt-2.5'
          : 'space-y-3 rounded-lg border border-[#2A2D34] bg-[#181A1E] p-4 text-zinc-100'
      }
      aria-label="Input dan Monitor Headset Web"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-200">
          <Headphones className="size-4 text-zinc-300" aria-hidden="true" />
          Input &amp; Monitor Headset
        </h2>
        <button
          type="button"
          onClick={() => (active ? stopInput?.() : startInput?.())}
          className={`rounded border px-2 py-0.5 text-[11px] font-bold transition-colors cursor-pointer ${FOCUS_RING} ${
            active
              ? 'border-[#DC2626] bg-[#DC2626]/20 text-red-200 hover:bg-[#DC2626]/30'
              : 'border-[#16A34A] bg-[#16A34A]/20 text-emerald-200 hover:bg-[#16A34A]/30'
          }`}
        >
          {active ? 'Matikan' : 'Aktifkan'}
        </button>
      </div>

      {error && (
        <p className="text-xs text-red-300" role="alert">
          {error}
        </p>
      )}

      <div className="space-y-2.5 rounded-md border border-[#2A2D34] bg-[#0E0F12] p-3">
        <div className={compact ? 'space-y-2' : 'grid grid-cols-1 gap-2.5 sm:grid-cols-2'}>
          <label className="block space-y-1">
            <span className="flex items-center gap-1 text-[11px] text-zinc-400">
              <Mic className="size-3" aria-hidden="true" />
              Input Audio
            </span>
            <select
              value={selectedInputId}
              onChange={(e) => selectInputDevice?.(e.target.value)}
              className={`w-full rounded border border-[#2F333B] bg-[#181A1E] px-2 py-1.5 text-xs text-zinc-100 ${FOCUS_RING}`}
            >
              {inputDevices.length === 0 ? (
                <option value="">Default Mikrofon</option>
              ) : (
                inputDevices.map((d, idx) => (
                  <option key={d.deviceId || idx} value={d.deviceId}>
                    {d.label || `Input Audio ${idx + 1}`}
                  </option>
                ))
              )}
            </select>
          </label>

          {sinkSupported && (
            <label className="block space-y-1">
              <span className="flex items-center gap-1 text-[11px] text-zinc-400">
                <Headphones className="size-3" aria-hidden="true" />
                Output Headset
              </span>
              <select
                value={selectedOutputId}
                onChange={(e) => selectOutputDevice?.(e.target.value)}
                className={`w-full rounded border border-[#2F333B] bg-[#181A1E] px-2 py-1.5 text-xs text-zinc-100 ${FOCUS_RING}`}
              >
                {outputDevices.length === 0 ? (
                  <option value="">Default Output</option>
                ) : (
                  outputDevices.map((d, idx) => (
                    <option key={d.deviceId || idx} value={d.deviceId}>
                      {d.label || `Output ${idx + 1}`}
                    </option>
                  ))
                )}
              </select>
            </label>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-1.5">
            {clipping && active && !muted && (
              <span className="rounded-sm bg-[#DC2626] px-1 py-0.5 font-mono text-[9px] font-black text-white">
                CLIP
              </span>
            )}
            <span className="font-mono text-[10px] tabular-nums text-zinc-400">{meterLabel}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleMonitoring}
              disabled={!active}
              aria-pressed={monitoring}
              className={`rounded border px-2 py-0.5 text-[11px] font-bold transition-colors disabled:opacity-40 cursor-pointer ${FOCUS_RING} ${
                monitoring
                  ? 'border-[#16A34A] bg-[#16A34A]/20 text-emerald-200'
                  : 'border-[#2F333B] bg-[#181A1E] text-zinc-300 hover:border-zinc-500'
              }`}
            >
              {monitoring ? 'Monitor: ON' : 'Monitor: OFF'}
            </button>
            <button
              type="button"
              onClick={toggleMute}
              disabled={!active}
              aria-pressed={muted}
              className={`rounded border px-2 py-0.5 text-[11px] font-bold transition-colors disabled:opacity-40 cursor-pointer ${FOCUS_RING} ${
                muted
                  ? 'border-[#DC2626] bg-[#DC2626]/20 text-red-200'
                  : 'border-[#2F333B] bg-[#181A1E] text-zinc-200 hover:border-zinc-500'
              }`}
            >
              {muted ? 'Dibisukan' : 'Bisukan'}
            </button>
          </div>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-sm bg-[#1F2228]" aria-hidden="true">
          <div className={`h-full transition-[width] duration-75 ${meterColor}`} style={{ width: `${meterPct}%` }} />
        </div>

        <label className="flex items-center gap-2 text-[11px] text-zinc-400">
          <span className="sr-only">Volume Monitor Headset</span>
          <input
            type="range"
            min="0"
            max="1.5"
            step="0.01"
            value={volume}
            disabled={!active}
            onChange={(event) => changeVolume?.(Number(event.target.value))}
            className={`min-w-0 flex-1 accent-zinc-200 ${FOCUS_RING}`}
          />
          <span className="w-11 text-right font-mono tabular-nums text-zinc-200">
            {Math.round(volume * 100)}%
          </span>
        </label>
      </div>
    </section>
  )
}

export default StudioRightSidebar
