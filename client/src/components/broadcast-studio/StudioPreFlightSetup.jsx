import React, { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Camera,
  Check,
  Clapperboard,
  Eye,
  EyeOff,
  Music,
  Pencil,
  Play,
  Square,
  Trash2,
  Upload,
  Video,
  VideoOff,
  Volume2,
  VolumeX
} from 'lucide-react'
import { NO_COPYRIGHT_TRACKS } from '../../lib/broadcastAudio'

const STEPS = [
  { id: 'event', title: 'Event & Intro', desc: 'Kategori, branding & pembuka', icon: Clapperboard },
  { id: 'sponsor', title: 'Sponsor & Logo', desc: 'Logo header & sponsor pojok', icon: Award },
  { id: 'music', title: 'Musik Latar', desc: 'Audio bebas hak cipta', icon: Music },
  { id: 'camera', title: 'Sumber Kamera', desc: 'Webcam / HDMI / IP Cam', icon: Camera }
]

const INTRO_THEMES = [
  ['cobalt-rush', 'Cobalt Rush (Solo Raya)'],
  ['championship-gold', 'Championship Gold'],
  ['midnight-neon', 'Midnight Neon Cyan'],
  ['clean-studio', 'Clean White Studio']
]

const BUG_POSITIONS = [
  ['top-left', 'Kiri Atas'],
  ['top-right', 'Kanan Atas'],
  ['bottom-left', 'Kiri Bawah'],
  ['bottom-right', 'Kanan Bawah']
]

const BOULDER_FORMATS = [
  ['rotation-single', 'Bergantian'],
  ['concurrent', 'Serentak']
]

const INPUT =
  'w-full rounded-lg border border-white/10 bg-[#080D1A] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 transition-colors focus:border-[#167BFF] focus:outline-none'

function Field({ label, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-[11px] font-medium text-slate-400">{label}</span>
      {children}
    </label>
  )
}

function Segmented({ options, value, onChange }) {
  return (
    <div className="inline-flex rounded-lg border border-white/10 bg-[#080D1A] p-0.5">
      {options.map(([id, label]) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange?.(id)}
          aria-pressed={value === id}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
            value === id ? 'bg-[#167BFF] text-white shadow-sm' : 'text-slate-400 hover:text-white'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

export function StudioPreFlightSetup({
  stageState,
  competitions = [],
  totalBoulders = 4,
  onSelectCategory,
  onSelectCompetition,
  onChangeBoulderFormat,
  onUpdateStage,
  brandingDraft,
  onChangeBrandingDraft,
  onSaveBranding,
  headerLogos = [],
  onUploadHeaderLogo,
  onRemoveHeaderLogo,
  uploadingLogo,
  introDraft,
  onChangeIntroDraft,
  onSaveIntro,
  sponsors = [],
  sponsorForm,
  onChangeSponsorForm,
  sponsorFile,
  onChangeSponsorFile,
  onSaveSponsor,
  savingSponsor,
  onDeleteSponsor,
  onToggleSponsorActive,
  onEditSponsor,
  onResetSponsorForm,
  bgmMonitorLocal = false,
  onToggleBgmMonitorLocal,
  onEnterLiveBroadcast
}) {
  const [stepIdx, setStepIdx] = useState(0)
  const [cameraDevices, setCameraDevices] = useState([])
  const [detectingCameras, setDetectingCameras] = useState(false)
  const [cameraDetectMsg, setCameraDetectMsg] = useState('')

  const step = STEPS[stepIdx]
  const isLastStep = stepIdx === STEPS.length - 1
  const isBoulder = stageState?.activeCategory !== 'speed'
  const branding = brandingDraft || {}
  const intro = introDraft || {}
  const form = sponsorForm || {}
  const sponsorBug = stageState?.layers?.sponsorBug || {}
  const bgm = stageState?.layers?.bgm || {}
  const bgmPlaying = Boolean(bgm.playing)
  const bgmTrackId = bgm.trackId || NO_COPYRIGHT_TRACKS[0]?.id
  const bgmVolume = Math.round((bgm.volume ?? 0.35) * 100)
  const bgmShowNowPlaying = bgm.showNowPlaying !== false
  const camera = stageState?.layers?.camera || {}
  const cameraEnabled = Boolean(camera.enabled)
  const logos = (headerLogos?.length ? headerLogos : branding.headerLogos || []).slice(0, 4)

  const updateBranding = (patch) => onChangeBrandingDraft?.({ ...branding, ...patch })
  const updateIntro = (patch) => onChangeIntroDraft?.({ ...intro, ...patch })
  const updateSponsorForm = (patch) => onChangeSponsorForm?.({ ...form, ...patch })
  const updateBgm = (patch) => onUpdateStage?.({ layers: { bgm: { ...bgm, ...patch } } })
  const updateCamera = (patch) => onUpdateStage?.({ layers: { camera: { ...camera, ...patch } } })

  const selectTrack = (trackId, extra = {}) => {
    const track = NO_COPYRIGHT_TRACKS.find((t) => t.id === trackId) || NO_COPYRIGHT_TRACKS[0]
    updateBgm({ trackId: track.id, title: track.title, artist: track.artist, ...extra })
  }

  const handleDetectCameras = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraDetectMsg('Browser tidak mendukung akses kamera.')
      return
    }
    setDetectingCameras(true)
    setCameraDetectMsg('')
    try {
      const tempStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      tempStream.getTracks().forEach((t) => t.stop())
      const all = await navigator.mediaDevices.enumerateDevices()
      const videoInputs = all.filter((d) => d.kind === 'videoinput')
      setCameraDevices(videoInputs)
      if (videoInputs.length === 0) {
        setCameraDetectMsg('Tidak ada kamera terdeteksi.')
      } else {
        setCameraDetectMsg(`${videoInputs.length} kamera siap dipilih.`)
        if (!camera.deviceId && videoInputs[0]?.deviceId) {
          updateCamera({
            deviceId: videoInputs[0].deviceId,
            deviceLabel: videoInputs[0].label || 'Kamera 1'
          })
        }
      }
    } catch {
      setCameraDetectMsg('Izin kamera ditolak atau kamera sedang digunakan aplikasi lain.')
    } finally {
      setDetectingCameras(false)
    }
  }

  const commitCurrentStep = () => {
    if (step.id === 'event') {
      onSaveBranding?.()
      onSaveIntro?.(false)
    }
  }

  const handleNext = () => {
    commitCurrentStep()
    if (isLastStep) {
      onEnterLiveBroadcast?.()
    } else {
      setStepIdx((i) => Math.min(STEPS.length - 1, i + 1))
    }
  }

  const activeTrack = NO_COPYRIGHT_TRACKS.find((t) => t.id === bgmTrackId) || NO_COPYRIGHT_TRACKS[0]
  const stepSummaries = {
    event: `${isBoulder ? 'Boulder' : 'Speed'}${isBoulder ? ` · ${stageState?.boulderFormat === 'concurrent' ? 'Serentak' : 'Bergantian'}` : ''}`,
    sponsor: `${sponsors.length} sponsor · ${logos.length} logo`,
    music: bgmPlaying ? `Aktif · ${activeTrack.title}` : activeTrack.title,
    camera: cameraEnabled ? 'Aktif' : 'OFF (Pakai OBS)'
  }

  return (
    <div className="mx-auto w-full max-w-5xl py-3">
      <div className="flex flex-col md:flex-row gap-5 items-start">
        {/* LEFT RAIL: Vertical Stepper */}
        <aside className="w-full md:w-64 shrink-0 rounded-2xl border border-white/[0.08] bg-[#0D1424] p-3 space-y-3">
          <div className="px-2 pt-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
              Persiapan Siaran
            </div>
            <h2 className="text-sm font-bold text-white mt-0.5">Setup Awal Broadcast</h2>
          </div>

          <nav aria-label="Langkah persiapan siaran" className="space-y-1">
            {STEPS.map((item, idx) => {
              const Icon = item.icon
              const active = idx === stepIdx
              const visited = idx < stepIdx
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    commitCurrentStep()
                    setStepIdx(idx)
                  }}
                  className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#167BFF]/15 text-white ring-1 ring-[#167BFF]/50'
                      : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                  }`}
                >
                  <span
                    className={`grid size-7 shrink-0 place-content-center rounded-lg text-xs font-bold ${
                      active
                        ? 'bg-[#167BFF] text-white'
                        : visited
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-white/[0.06] text-slate-400'
                    }`}
                  >
                    {visited && !active ? <Check size={13} /> : <Icon size={14} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold truncate">{item.title}</div>
                    <div className="text-[11px] text-slate-500 truncate">{stepSummaries[item.id]}</div>
                  </div>
                </button>
              )
            })}
          </nav>

          <div className="border-t border-white/[0.07] pt-3 px-1">
            <button
              type="button"
              onClick={() => {
                commitCurrentStep()
                onEnterLiveBroadcast?.()
              }}
              className="w-full rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/[0.07] py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer transition-colors"
            >
              Langsung ke Live Broadcast →
            </button>
          </div>
        </aside>

        {/* RIGHT SURFACE: Clean Form Card */}
        <section className="flex-1 min-w-0 w-full rounded-2xl border border-white/[0.08] bg-[#0D1424] flex flex-col">
          {/* Card Header */}
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-3.5">
            <div>
              <h3 className="text-sm font-bold text-white">
                {stepIdx + 1}. {step.title}
              </h3>
              <p className="text-xs text-slate-400">{step.desc}</p>
            </div>
            <span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-[11px] font-semibold text-slate-400">
              Langkah {stepIdx + 1} / {STEPS.length}
            </span>
          </div>

          {/* Card Body */}
          <div className="p-5 space-y-5">
            {step.id === 'event' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                  <div>
                    <span className="mb-1.5 block text-[11px] font-medium text-slate-400">Disiplin Lomba</span>
                    <Segmented
                      options={[
                        ['boulder', 'Boulder'],
                        ['speed', 'Speed']
                      ]}
                      value={isBoulder ? 'boulder' : 'speed'}
                      onChange={(cat) => onSelectCategory?.(cat)}
                    />
                  </div>
                  <Field label="Kompetisi Aktif">
                    <select
                      value={stageState?.competitionId ?? ''}
                      onChange={(e) => onSelectCompetition?.(e.target.value ? Number(e.target.value) : null)}
                      className={INPUT}
                    >
                      <option value="">Otomatis (Event Aktif)</option>
                      {competitions.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.status ? `${c.name} · ${c.status}` : c.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  {isBoulder && (
                    <div>
                      <span className="mb-1.5 block text-[11px] font-medium text-slate-400">
                        Format ({totalBoulders} Jalur)
                      </span>
                      <Segmented
                        options={BOULDER_FORMATS}
                        value={stageState?.boulderFormat || 'rotation-single'}
                        onChange={(fmt) => onChangeBoulderFormat?.(fmt)}
                      />
                    </div>
                  )}
                </div>

                <div className="border-t border-white/[0.06] pt-4 space-y-3">
                  <div className="text-xs font-semibold text-slate-200">Identitas &amp; Branding Siaran</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Field label="Judul Acara">
                      <input
                        type="text"
                        value={branding.eventTitle || ''}
                        onChange={(e) => updateBranding({ eventTitle: e.target.value })}
                        placeholder="Panjat Tebing"
                        className={INPUT}
                      />
                    </Field>
                    <Field label="Subjudul / Tahun">
                      <input
                        type="text"
                        value={branding.eventSubtitle || ''}
                        onChange={(e) => updateBranding({ eventSubtitle: e.target.value })}
                        placeholder="Solo Raya 2026"
                        className={INPUT}
                      />
                    </Field>
                    <Field label="Nama Channel">
                      <input
                        type="text"
                        value={branding.channelName || ''}
                        onChange={(e) => updateBranding({ channelName: e.target.value })}
                        placeholder="FPTI Live"
                        className={INPUT}
                      />
                    </Field>
                  </div>
                </div>

                <div className="border-t border-white/[0.06] pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-200">Layar Pembuka (Intro Slate)</span>
                    <span className="text-[11px] text-slate-500">Tampil saat memilih template Opening</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field label="Tema Visual">
                      <select
                        value={intro.theme || 'cobalt-rush'}
                        onChange={(e) => updateIntro({ theme: e.target.value })}
                        className={INPUT}
                      >
                        {INTRO_THEMES.map(([id, label]) => (
                          <option key={id} value={id}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Eyebrow / Kicker">
                      <input
                        type="text"
                        value={intro.eyebrow || ''}
                        onChange={(e) => updateIntro({ eyebrow: e.target.value })}
                        placeholder="SIRKUIT PANJAT TEBING"
                        className={INPUT}
                      />
                    </Field>
                    <Field label="Judul Utama (Headline)">
                      <input
                        type="text"
                        value={intro.headline || ''}
                        onChange={(e) => updateIntro({ headline: e.target.value })}
                        placeholder="SOLO RAYA 2026"
                        className={INPUT}
                      />
                    </Field>
                    <Field label="Subjudul Babak">
                      <input
                        type="text"
                        value={intro.subheadline || ''}
                        onChange={(e) => updateIntro({ subheadline: e.target.value })}
                        placeholder="GRAND FINAL — BOULDER & SPEED"
                        className={INPUT}
                      />
                    </Field>
                    <Field label="Lokasi / Venue">
                      <input
                        type="text"
                        value={intro.venue || ''}
                        onChange={(e) => updateIntro({ venue: e.target.value })}
                        placeholder="FPTI KARANGANYAR • JAWA TENGAH"
                        className={INPUT}
                      />
                    </Field>
                    <Field label="Teks Status Bawah">
                      <input
                        type="text"
                        value={intro.ctaBadge || ''}
                        onChange={(e) => updateIntro({ ctaBadge: e.target.value })}
                        placeholder="PERTANDINGAN SEGERA DIMULAI"
                        className={INPUT}
                      />
                    </Field>
                  </div>
                </div>
              </>
            )}

            {step.id === 'sponsor' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-200">Logo Header (Maks. 4)</div>
                    <div className="text-[11px] text-slate-400">Tampil di pojok atas layar siaran.</div>
                  </div>
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">
                    <Upload size={13} />
                    {uploadingLogo ? 'Mengunggah...' : 'Tambah Logo'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="hidden"
                      disabled={uploadingLogo || logos.length >= 4}
                      onChange={(e) => onUploadHeaderLogo?.(e)}
                    />
                  </label>
                </div>

                {logos.length > 0 && (
                  <div className="grid grid-cols-4 gap-2.5">
                    {logos.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="relative rounded-lg border border-white/10 bg-[#080D1A] p-2 flex items-center justify-center h-14"
                      >
                        <img src={url} alt={`Logo ${idx + 1}`} className="max-h-10 max-w-full object-contain" />
                        <button
                          type="button"
                          onClick={() => onRemoveHeaderLogo?.(idx)}
                          title="Hapus logo"
                          className="absolute -right-1.5 -top-1.5 grid size-5 place-content-center rounded-full bg-red-600 text-white hover:bg-red-500 cursor-pointer"
                        >
                          <Trash2 size={10} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="border-t border-white/[0.06] pt-4 grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <form
                    onSubmit={(e) => {
                      e?.preventDefault?.()
                      if (form.name?.trim()) onSaveSponsor?.(e)
                    }}
                    className="space-y-3"
                  >
                    <div className="text-xs font-semibold text-slate-200">
                      {form.id ? 'Edit Sponsor' : 'Tambah Sponsor Baru'}
                    </div>
                    <Field label="Nama Sponsor">
                      <input
                        type="text"
                        value={form.name || ''}
                        onChange={(e) => updateSponsorForm({ name: e.target.value })}
                        placeholder="Mis. Eiger Adventure"
                        className={INPUT}
                      />
                    </Field>
                    <div className="grid grid-cols-2 gap-2.5">
                      <Field label="Tier">
                        <select
                          value={form.tier || 'official'}
                          onChange={(e) => updateSponsorForm({ tier: e.target.value })}
                          className={INPUT}
                        >
                          <option value="title">Title Sponsor</option>
                          <option value="official">Official Partner</option>
                          <option value="partner">Supported By</option>
                        </select>
                      </Field>
                      <Field label="Lokasi Tampil">
                        <select
                          value={form.placement || 'all'}
                          onChange={(e) => updateSponsorForm({ placement: e.target.value })}
                          className={INPUT}
                        >
                          <option value="all">Semua Slot</option>
                          <option value="bug">Corner Bug</option>
                          <option value="ticker">Teks Berjalan</option>
                          <option value="bumper">Layar Jeda</option>
                        </select>
                      </Field>
                    </div>
                    <Field label="Logo Sponsor (Upload atau URL)">
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={(e) => onChangeSponsorFile?.(e.target.files?.[0] || null)}
                        className="mb-2 w-full text-xs text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-[#167BFF]/20 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-sky-200"
                      />
                      <input
                        type="text"
                        value={form.logo_url || ''}
                        onChange={(e) => updateSponsorForm({ logo_url: e.target.value })}
                        placeholder="Atau URL logo (/logo.jpeg)"
                        className={INPUT}
                      />
                    </Field>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={savingSponsor}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#167BFF] hover:bg-blue-500 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                      >
                        <Upload size={13} />
                        {savingSponsor ? 'Menyimpan...' : form.id ? 'Simpan Sponsor' : 'Tambah Sponsor'}
                      </button>
                      {form.id && (
                        <button
                          type="button"
                          onClick={() => onResetSponsorForm?.()}
                          className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
                        >
                          Batal
                        </button>
                      )}
                    </div>
                  </form>

                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      <Field label="Posisi Corner Bug">
                        <select
                          value={sponsorBug.position || 'top-left'}
                          onChange={(e) =>
                            onUpdateStage?.({ layers: { sponsorBug: { ...sponsorBug, position: e.target.value } } })
                          }
                          className={INPUT}
                        >
                          {BUG_POSITIONS.map(([id, label]) => (
                            <option key={id} value={id}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Rotasi (detik)">
                        <input
                          type="number"
                          min={3}
                          max={120}
                          value={sponsorBug.rotationSeconds || 18}
                          onChange={(e) =>
                            onUpdateStage?.({
                              layers: {
                                sponsorBug: {
                                  ...sponsorBug,
                                  rotationSeconds: Math.max(3, parseInt(e.target.value, 10) || 18)
                                }
                              }
                            })
                          }
                          className={INPUT}
                        />
                      </Field>
                    </div>

                    <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                      {sponsors.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-white/10 py-6 text-center text-xs text-slate-500">
                          Belum ada sponsor terdaftar.
                        </div>
                      ) : (
                        sponsors.map((sp) => (
                          <div
                            key={sp.id}
                            className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-[#080D1A] px-2.5 py-2"
                          >
                            <img
                              src={sp.logo_url}
                              alt={sp.name}
                              className="size-8 shrink-0 rounded bg-white object-contain p-0.5"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-semibold text-white">{sp.name}</div>
                              <div className="truncate text-[11px] text-slate-500">
                                {sp.tier} · {sp.placement}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onToggleSponsorActive?.(sp)}
                              className={`grid size-7 place-content-center rounded border cursor-pointer ${
                                sp.is_active
                                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                  : 'border-white/10 text-slate-500'
                              }`}
                            >
                              {sp.is_active ? <Eye size={12} /> : <EyeOff size={12} />}
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditSponsor?.(sp)}
                              className="grid size-7 place-content-center rounded border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                            >
                              <Pencil size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteSponsor?.(sp.id)}
                              className="grid size-7 place-content-center rounded border border-red-500/30 text-red-300 hover:bg-red-500/15 cursor-pointer"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}

            {step.id === 'music' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-200">Pilih Lagu Bebas Hak Cipta</div>
                    <div className="text-[11px] text-slate-400">Aman untuk YouTube, Instagram, dan TikTok.</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {onToggleBgmMonitorLocal && (
                      <button
                        type="button"
                        onClick={onToggleBgmMonitorLocal}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                          bgmMonitorLocal
                            ? 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                            : 'border-white/10 bg-[#080D1A] text-slate-400 hover:text-white'
                        }`}
                      >
                        {bgmMonitorLocal ? <Volume2 size={13} /> : <VolumeX size={13} />}
                        {bgmMonitorLocal ? 'Monitor ON' : 'Monitor OFF'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => selectTrack(bgmTrackId, { playing: !bgmPlaying })}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer ${
                        bgmPlaying ? 'bg-[#E11D23] hover:bg-red-500' : 'bg-emerald-600 hover:bg-emerald-500'
                      }`}
                    >
                      {bgmPlaying ? <Square size={12} /> : <Play size={12} />}
                      {bgmPlaying ? 'Stop Musik' : 'Putar Musik'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {NO_COPYRIGHT_TRACKS.map((track) => {
                    const active = bgmTrackId === track.id
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => selectTrack(track.id)}
                        className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left cursor-pointer transition-colors ${
                          active
                            ? 'border-[#167BFF] bg-[#167BFF]/15 text-white'
                            : 'border-white/10 bg-[#080D1A] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{track.title}</div>
                          <div className="text-[11px] text-slate-400 truncate">{track.genre}</div>
                        </div>
                        {active && <Check size={14} className="text-sky-400 shrink-0" />}
                      </button>
                    )
                  })}
                </div>

                <div className="border-t border-white/[0.06] pt-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3 flex-1 min-w-[200px]">
                    <Volume2 size={14} className="text-slate-400 shrink-0" />
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={bgmVolume}
                      onChange={(e) => updateBgm({ volume: Number(e.target.value) / 100 })}
                      className="w-full accent-[#167BFF]"
                    />
                    <span className="text-xs font-semibold text-slate-300 tabular-nums w-10 text-right">
                      {bgmVolume}%
                    </span>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bgmShowNowPlaying}
                      onChange={(e) => updateBgm({ showNowPlaying: e.target.checked })}
                      className="accent-[#167BFF]"
                    />
                    Munculkan judul lagu sesekali di layar (tiap 45 dtk)
                  </label>
                </div>
              </div>
            )}

            {step.id === 'camera' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-200">Perangkat Kamera Browser</div>
                    <div className="text-[11px] text-slate-400">
                      Jika mengambil video langsung di OBS Studio, biarkan Kamera OFF agar layar stage tetap transparan.
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDetectCameras}
                      disabled={detectingCameras}
                      className="rounded-lg border border-white/15 bg-[#080D1A] hover:border-white/30 px-3 py-1.5 text-xs font-semibold text-slate-200 cursor-pointer disabled:opacity-50"
                    >
                      {detectingCameras ? 'Mencari...' : 'Deteksi Kamera'}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateCamera({ enabled: !cameraEnabled })}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer ${
                        cameraEnabled ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-slate-700 hover:bg-slate-600'
                      }`}
                    >
                      {cameraEnabled ? <Video size={13} /> : <VideoOff size={13} />}
                      {cameraEnabled ? 'Kamera ON' : 'Kamera OFF'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Kamera Utama / Kiri (Cam 1)">
                    <select
                      value={camera.deviceId || ''}
                      onChange={(e) => {
                        const dev = cameraDevices.find((d) => d.deviceId === e.target.value)
                        updateCamera({ deviceId: e.target.value, deviceLabel: dev?.label || 'Kamera 1' })
                      }}
                      className={INPUT}
                    >
                      <option value="">Kamera Default Browser</option>
                      {cameraDevices.map((d, idx) => (
                        <option key={d.deviceId || idx} value={d.deviceId}>
                          {d.label || `Kamera ${idx + 1}`}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Kamera Kanan (Khusus Belah 2)">
                    <select
                      value={camera.cam2DeviceId || ''}
                      onChange={(e) => {
                        const dev = cameraDevices.find((d) => d.deviceId === e.target.value)
                        updateCamera({ cam2DeviceId: e.target.value, cam2Label: dev?.label || 'Kamera 2' })
                      }}
                      className={INPUT}
                    >
                      <option value="">Sama dengan Kamera 1</option>
                      {cameraDevices.map((d, idx) => (
                        <option key={d.deviceId || idx} value={d.deviceId}>
                          {d.label || `Kamera ${idx + 1}`}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <input
                    type="text"
                    value={camera.streamUrl || ''}
                    onChange={(e) => updateCamera({ streamUrl: e.target.value })}
                    placeholder="Opsional: URL IP Camera / MJPEG"
                    className={`${INPUT} flex-1 min-w-[220px]`}
                  />
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={Boolean(camera.mirror)}
                      onChange={(e) => updateCamera({ mirror: e.target.checked })}
                      className="accent-[#167BFF]"
                    />
                    Cermin (Mirror)
                  </label>
                </div>

                {cameraDetectMsg && <div className="text-xs text-sky-300">{cameraDetectMsg}</div>}
              </div>
            )}
          </div>

          {/* Card Footer: Unified Navigation & Primary CTA */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] bg-[#0B111F] px-5 py-3 rounded-b-2xl">
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              disabled={stepIdx === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ArrowLeft size={13} /> Kembali
            </button>

            <div className="flex items-center gap-2">
              {!isLastStep && (
                <button
                  type="button"
                  onClick={() => setStepIdx((i) => Math.min(STEPS.length - 1, i + 1))}
                  className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
                >
                  Lewati
                </button>
              )}
              <button
                type="button"
                onClick={handleNext}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold cursor-pointer ${
                  isLastStep
                    ? 'bg-[#10B981] hover:bg-emerald-500 text-slate-950'
                    : 'bg-[#167BFF] hover:bg-blue-500 text-white'
                }`}
              >
                {isLastStep ? 'Masuk ke Live Broadcast' : 'Simpan & Lanjut'}
                <ArrowRight size={13} />
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

export default StudioPreFlightSetup
