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
  { id: 'event', title: 'Event & Intro', desc: 'Kategori, branding & layar pembuka', icon: Clapperboard },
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
  'w-full rounded-xl border border-slate-200/80 bg-[#F4F6FA] px-3.5 py-2.5 text-xs font-medium text-slate-900 placeholder:text-slate-400 transition-all focus:bg-white focus:border-[#2538EB] focus:ring-4 focus:ring-blue-500/10 focus:outline-none'

function Field({ label, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.05em] text-slate-600">
        {label}
      </span>
      {children}
    </label>
  )
}

function Segmented({ options, value, onChange }) {
  return (
    <div className="inline-flex rounded-xl border border-slate-200 bg-[#F4F6FA] p-1">
      {options.map(([id, label]) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange?.(id)}
          aria-pressed={value === id}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition-all ${
            value === id
              ? 'bg-[#2538EB] text-white shadow-sm'
              : 'text-slate-500 hover:text-slate-900'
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
  const StepIcon = step.icon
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
  const progressPct = Math.round(((stepIdx + 1) / STEPS.length) * 100)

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

  return (
    <div className="mx-auto w-full max-w-5xl py-1">
      <div className="flex flex-col md:flex-row gap-5 items-start">
        {/* LEFT RAIL: Clean Vertical Stepper (matches reference) */}
        <aside className="w-full md:w-64 shrink-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_14px_38px_rgba(15,23,42,0.06)] flex flex-col justify-between">
          <div>
            <div className="mb-6 flex items-center gap-3">
              <div className="grid size-9 place-content-center rounded-xl bg-[#2538EB] text-white shadow-sm">
                <span className="size-2.5 rounded-full bg-white" />
              </div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-600">
                  Persiapan Siaran
                </div>
                <div className="text-sm font-bold text-slate-900">Setup Broadcast</div>
              </div>
            </div>

            <nav aria-label="Langkah persiapan siaran" className="relative">
              {STEPS.map((item, idx) => {
                const Icon = item.icon
                const active = idx === stepIdx
                const completed = idx < stepIdx
                const isLast = idx === STEPS.length - 1

                return (
                  <div key={item.id} className="relative flex gap-3.5 pb-6 last:pb-0">
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className={`absolute left-[15px] top-8 bottom-0 w-0.5 ${
                          completed ? 'bg-emerald-500' : 'bg-slate-200'
                        }`}
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        commitCurrentStep()
                        setStepIdx(idx)
                      }}
                      className="group flex w-full items-start gap-3.5 text-left cursor-pointer"
                    >
                      <span
                        className={`relative z-10 grid size-8 shrink-0 place-content-center rounded-full text-xs font-bold transition-all ${
                          completed
                            ? 'bg-emerald-500 text-white'
                            : active
                            ? 'bg-[#2538EB] text-white ring-4 ring-blue-100'
                            : 'border-2 border-slate-200 bg-white text-slate-400 group-hover:border-slate-300'
                        }`}
                      >
                        {completed ? <Check size={14} strokeWidth={2.5} /> : <Icon size={14} />}
                      </span>
                      <div className="min-w-0 pt-0.5">
                        <div className="text-xs font-semibold uppercase tracking-[0.05em] text-slate-500">
                          STEP {idx + 1}
                        </div>
                        <div
                          className={`text-sm font-bold leading-snug ${
                            active
                              ? 'text-slate-900'
                              : completed
                              ? 'text-slate-800'
                              : 'text-slate-600 group-hover:text-slate-800'
                          }`}
                        >
                          {item.title}
                        </div>
                      </div>
                    </button>
                  </div>
                )
              })}
            </nav>
          </div>

          <button
            type="button"
            onClick={() => {
              commitCurrentStep()
              onEnterLiveBroadcast?.()
            }}
            className="mt-6 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] hover:bg-slate-100 px-3.5 py-2.5 text-left transition-colors cursor-pointer"
          >
            <div className="text-[11px] text-slate-500">Sudah siap tanpa ubah data?</div>
            <div className="text-xs font-bold text-[#2538EB]">Langsung ke Live Broadcast →</div>
          </button>
        </aside>

        {/* RIGHT CARD: Clean Form Surface */}
        <section className="flex-1 min-w-0 w-full rounded-2xl border border-slate-200/80 bg-white shadow-[0_14px_38px_rgba(15,23,42,0.06)] overflow-hidden">
          {/* Card Header + Progress Line */}
          <div className="px-6 pt-5 pb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="grid size-9 place-content-center rounded-full bg-[#2538EB] text-white">
                <StepIcon size={16} />
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">
                  STEP {stepIdx + 1} / {STEPS.length}
                </div>
                <h2 className="text-base font-bold text-slate-900">{step.title}</h2>
              </div>
            </div>
            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-[#2538EB]">
              In Progress
            </span>
          </div>
          <div className="h-1 w-full bg-slate-100">
            <div
              className="h-full bg-[#2538EB] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Card Body */}
          <div className="p-5 space-y-4">
            {step.id === 'event' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                  <div>
                    <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">
                      Disiplin Lomba
                    </span>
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
                      <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">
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

                <div className="border-t border-slate-100 pt-4 space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">
                    Branding Acara
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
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

                <div className="border-t border-slate-100 pt-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">
                      Layar Pembuka (Intro Slate)
                    </span>
                    <span className="text-[11px] text-slate-400">Tampil saat template Opening dipilih</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                    <div className="text-xs font-bold text-slate-800">Logo Header (Maks. 4)</div>
                    <div className="text-xs text-slate-400">Tampil di pojok atas layar siaran.</div>
                  </div>
                  <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F4F6FA] hover:bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer">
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
                  <div className="grid grid-cols-4 gap-3">
                    {logos.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="relative rounded-xl border border-slate-200 bg-[#F8FAFC] p-2 flex items-center justify-center h-14"
                      >
                        <img src={url} alt={`Logo ${idx + 1}`} className="max-h-10 max-w-full object-contain" />
                        <button
                          type="button"
                          onClick={() => onRemoveHeaderLogo?.(idx)}
                          title="Hapus logo"
                          className="absolute -right-1.5 -top-1.5 grid size-5 place-content-center rounded-full bg-red-500 text-white hover:bg-red-600 cursor-pointer shadow-sm"
                        >
                          <Trash2 size={10} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="border-t border-slate-100 pt-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <form
                    onSubmit={(e) => {
                      e?.preventDefault?.()
                      if (form.name?.trim()) onSaveSponsor?.(e)
                    }}
                    className="space-y-3"
                  >
                    <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">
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
                        className="mb-2 w-full text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#2538EB]"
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
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2538EB] hover:bg-blue-700 py-2.5 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                      >
                        <Upload size={13} />
                        {savingSponsor ? 'Menyimpan...' : form.id ? 'Simpan Sponsor' : 'Tambah Sponsor'}
                      </button>
                      {form.id && (
                        <button
                          type="button"
                          onClick={() => onResetSponsorForm?.()}
                          className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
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
                        <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                          Belum ada sponsor terdaftar.
                        </div>
                      ) : (
                        sponsors.map((sp) => (
                          <div
                            key={sp.id}
                            className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3 py-2"
                          >
                            <img
                              src={sp.logo_url}
                              alt={sp.name}
                              className="size-8 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-0.5"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-bold text-slate-800">{sp.name}</div>
                              <div className="truncate text-[11px] text-slate-400">
                                {sp.tier} · {sp.placement}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onToggleSponsorActive?.(sp)}
                              className={`grid size-7 place-content-center rounded-lg border cursor-pointer ${
                                sp.is_active
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-600'
                                  : 'border-slate-200 bg-white text-slate-400'
                              }`}
                            >
                              {sp.is_active ? <Eye size={12} /> : <EyeOff size={12} />}
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditSponsor?.(sp)}
                              className="grid size-7 place-content-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                              <Pencil size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteSponsor?.(sp.id)}
                              className="grid size-7 place-content-center rounded-lg border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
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
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-800">Pilih Lagu Bebas Hak Cipta</div>
                    <div className="text-xs text-slate-400">Aman untuk YouTube, Instagram, dan TikTok.</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {onToggleBgmMonitorLocal && (
                      <button
                        type="button"
                        onClick={onToggleBgmMonitorLocal}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          bgmMonitorLocal
                            ? 'border-blue-200 bg-blue-50 text-[#2538EB]'
                            : 'border-slate-200 bg-white text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        {bgmMonitorLocal ? <Volume2 size={13} /> : <VolumeX size={13} />}
                        {bgmMonitorLocal ? 'Monitor ON' : 'Monitor OFF'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => selectTrack(bgmTrackId, { playing: !bgmPlaying })}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer ${
                        bgmPlaying ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'
                      }`}
                    >
                      {bgmPlaying ? <Square size={12} /> : <Play size={12} />}
                      {bgmPlaying ? 'Stop Musik' : 'Putar Musik'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {NO_COPYRIGHT_TRACKS.map((track) => {
                    const active = bgmTrackId === track.id
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => selectTrack(track.id)}
                        className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left cursor-pointer transition-all ${
                          active
                            ? 'border-[#2538EB] bg-blue-50/70 text-slate-900 ring-4 ring-blue-500/10'
                            : 'border-slate-200/80 bg-[#F8FAFC] text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{track.title}</div>
                          <div className="text-[11px] text-slate-500 truncate">{track.genre}</div>
                        </div>
                        {active && <Check size={15} className="text-[#2538EB] shrink-0" />}
                      </button>
                    )
                  })}
                </div>

                <div className="border-t border-slate-100 pt-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3 flex-1 min-w-[200px]">
                    <Volume2 size={15} className="text-slate-400 shrink-0" />
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={bgmVolume}
                      onChange={(e) => updateBgm({ volume: Number(e.target.value) / 100 })}
                      className="w-full accent-[#2538EB]"
                    />
                    <span className="text-xs font-bold text-slate-700 tabular-nums w-10 text-right">
                      {bgmVolume}%
                    </span>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bgmShowNowPlaying}
                      onChange={(e) => updateBgm({ showNowPlaying: e.target.checked })}
                      className="accent-[#2538EB]"
                    />
                    Munculkan judul lagu sesekali di layar (tiap 45 dtk)
                  </label>
                </div>
              </div>
            )}

            {step.id === 'camera' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-800">Perangkat Kamera Browser</div>
                    <div className="text-xs text-slate-400">
                      Jika mengambil video langsung di OBS Studio, biarkan Kamera OFF agar layar stage tetap transparan.
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDetectCameras}
                      disabled={detectingCameras}
                      className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
                    >
                      {detectingCameras ? 'Mencari...' : 'Deteksi Kamera'}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateCamera({ enabled: !cameraEnabled })}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer ${
                        cameraEnabled ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-slate-700 hover:bg-slate-800'
                      }`}
                    >
                      {cameraEnabled ? <Video size={13} /> : <VideoOff size={13} />}
                      {cameraEnabled ? 'Kamera ON' : 'Kamera OFF'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={Boolean(camera.mirror)}
                      onChange={(e) => updateCamera({ mirror: e.target.checked })}
                      className="accent-[#2538EB]"
                    />
                    Cermin (Mirror)
                  </label>
                </div>

                {cameraDetectMsg && <div className="text-xs font-medium text-[#2538EB]">{cameraDetectMsg}</div>}
              </div>
            )}
          </div>

          {/* Card Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-[#F8FAFC] px-5 py-3">
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              disabled={stepIdx === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ArrowLeft size={13} /> Kembali
            </button>

            <div className="flex items-center gap-2.5">
              {!isLastStep && (
                <button
                  type="button"
                  onClick={() => setStepIdx((i) => Math.min(STEPS.length - 1, i + 1))}
                  className="rounded-xl px-3 py-2 text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  Lewati
                </button>
              )}
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2538EB] hover:bg-blue-700 px-5 py-2.5 text-xs font-bold text-white shadow-sm cursor-pointer"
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
