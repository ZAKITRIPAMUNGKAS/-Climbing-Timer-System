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
  Save,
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
  { id: 'event', label: '1. Event & Intro', hint: 'Kategori, branding & layar pembuka', icon: Clapperboard },
  { id: 'sponsor', label: '2. Sponsor & Logo', hint: 'Logo header & sponsor pojok', icon: Award },
  { id: 'music', label: '3. Musik Latar', hint: 'Lagu bebas hak cipta', icon: Music },
  { id: 'camera', label: '4. Kamera', hint: 'Webcam / capture card', icon: Camera }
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

const INPUT_CLASS =
  'w-full rounded-lg border border-white/15 bg-[#070B14] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#167BFF] focus:outline-none'
const CARD_CLASS = 'rounded-xl border border-white/[0.08] bg-[#0F172A] p-4 space-y-3'
const SUBCARD_CLASS = 'rounded-lg border border-white/10 bg-[#101828] p-3 space-y-2.5'

function Field({ label, children, className = '' }) {
  return (
    <label className={`block text-xs ${className}`}>
      <span className="mb-1 block text-[11px] font-semibold text-slate-400">{label}</span>
      {children}
    </label>
  )
}

function SegmentedToggle({ options, value, onChange }) {
  return (
    <div className="inline-flex rounded-lg border border-white/10 bg-[#101828] p-0.5">
      {options.map(([id, label]) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange?.(id)}
          aria-pressed={value === id}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
            value === id ? 'bg-[#167BFF] text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

function SectionTitle({ title, desc, action }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h3 className="text-sm font-bold text-white">{title}</h3>
        {desc && <p className="text-xs text-slate-400">{desc}</p>}
      </div>
      {action}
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
  const [savedFlash, setSavedFlash] = useState('')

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

  const flash = (text) => {
    setSavedFlash(text)
    setTimeout(() => setSavedFlash(''), 2500)
  }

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
        setCameraDetectMsg('Tidak ada kamera yang terdeteksi.')
      } else {
        setCameraDetectMsg(`${videoInputs.length} kamera terdeteksi.`)
        if (!camera.deviceId && videoInputs[0]?.deviceId) {
          updateCamera({
            deviceId: videoInputs[0].deviceId,
            deviceLabel: videoInputs[0].label || 'Kamera 1'
          })
        }
      }
    } catch {
      setCameraDetectMsg('Izin kamera ditolak atau kamera sedang dipakai aplikasi lain.')
    } finally {
      setDetectingCameras(false)
    }
  }

  const handleSponsorSubmit = (e) => {
    e?.preventDefault?.()
    if (!form.name?.trim()) return
    onSaveSponsor?.(e)
  }

  // ---------- STEP 1: EVENT & INTRO ----------
  const renderEventStep = () => (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="space-y-4">
        <section className={CARD_CLASS}>
          <SectionTitle title="Kategori & Kompetisi" desc="Pilih lomba yang akan disiarkan." />
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedToggle
              options={[
                ['boulder', 'Boulder'],
                ['speed', 'Speed']
              ]}
              value={isBoulder ? 'boulder' : 'speed'}
              onChange={(cat) => onSelectCategory?.(cat)}
            />
            {isBoulder && (
              <span className="text-[11px] text-slate-400">{totalBoulders} jalur boulder</span>
            )}
          </div>
          <Field label="Kompetisi">
            <select
              value={stageState?.competitionId ?? ''}
              onChange={(e) => {
                const raw = e.target.value
                const num = Number(raw)
                onSelectCompetition?.(raw === '' ? null : Number.isNaN(num) ? raw : num)
              }}
              className={INPUT_CLASS}
            >
              <option value="">— Pilih Kompetisi —</option>
              {competitions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.status ? ` (${c.status})` : ''}
                </option>
              ))}
            </select>
          </Field>
          {isBoulder && (
            <div className="space-y-1">
              <span className="block text-[11px] font-semibold text-slate-400">Format Boulder</span>
              <SegmentedToggle
                options={BOULDER_FORMATS}
                value={stageState?.boulderFormat || 'rotation-single'}
                onChange={(fmt) => onChangeBoulderFormat?.(fmt)}
              />
            </div>
          )}
        </section>

        <section className={CARD_CLASS}>
          <SectionTitle title="Branding Acara" desc="Judul yang tampil di header & layar siaran." />
          <Field label="Judul Acara">
            <input
              type="text"
              value={branding.eventTitle || ''}
              onChange={(e) => updateBranding({ eventTitle: e.target.value })}
              placeholder="mis. Panjat Tebing"
              className={INPUT_CLASS}
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <Field label="Subjudul">
              <input
                type="text"
                value={branding.eventSubtitle || ''}
                onChange={(e) => updateBranding({ eventSubtitle: e.target.value })}
                placeholder="mis. Solo Raya 2026"
                className={INPUT_CLASS}
              />
            </Field>
            <Field label="Nama Channel">
              <input
                type="text"
                value={branding.channelName || ''}
                onChange={(e) => updateBranding({ channelName: e.target.value })}
                placeholder="mis. Solo Raya Climbing"
                className={INPUT_CLASS}
              />
            </Field>
          </div>
          <button
            type="button"
            onClick={(e) => {
              onSaveBranding?.(e)
              flash('Branding disimpan')
            }}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#167BFF] hover:bg-blue-500 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Save size={13} /> Simpan Branding
          </button>
        </section>
      </div>

      <section className={CARD_CLASS}>
        <SectionTitle title="Layar Pembuka (Intro Slate)" desc="Tampil saat template Opening diputar." />
        <Field label="Tema Visual">
          <select
            value={intro.theme || 'cobalt-rush'}
            onChange={(e) => updateIntro({ theme: e.target.value })}
            className={INPUT_CLASS}
          >
            {INTRO_THEMES.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Teks Kecil Atas (Eyebrow)">
          <input
            type="text"
            value={intro.eyebrow || ''}
            onChange={(e) => updateIntro({ eyebrow: e.target.value })}
            placeholder="mis. SIRKUIT PANJAT TEBING"
            className={INPUT_CLASS}
          />
        </Field>
        <Field label="Judul Besar (Headline)">
          <input
            type="text"
            value={intro.headline || ''}
            onChange={(e) => updateIntro({ headline: e.target.value })}
            placeholder="mis. SOLO RAYA 2026"
            className={INPUT_CLASS}
          />
        </Field>
        <Field label="Subjudul">
          <input
            type="text"
            value={intro.subheadline || ''}
            onChange={(e) => updateIntro({ subheadline: e.target.value })}
            placeholder="mis. GRAND FINAL — BOULDER & SPEED"
            className={INPUT_CLASS}
          />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <Field label="Lokasi / Venue">
            <input
              type="text"
              value={intro.venue || ''}
              onChange={(e) => updateIntro({ venue: e.target.value })}
              placeholder="mis. FPTI KARANGANYAR"
              className={INPUT_CLASS}
            />
          </Field>
          <Field label="Badge Ajakan">
            <input
              type="text"
              value={intro.ctaBadge || ''}
              onChange={(e) => updateIntro({ ctaBadge: e.target.value })}
              placeholder="mis. SEGERA DIMULAI"
              className={INPUT_CLASS}
            />
          </Field>
        </div>
        <button
          type="button"
          onClick={(e) => {
            onSaveIntro?.(e)
            flash('Intro disimpan')
          }}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#167BFF] hover:bg-blue-500 py-2 text-xs font-bold text-white cursor-pointer"
        >
          <Save size={13} /> Simpan Intro
        </button>
      </section>
    </div>
  )

  // ---------- STEP 2: SPONSOR & LOGO ----------
  const renderSponsorStep = () => (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="space-y-4">
        <section className={CARD_CLASS}>
          <SectionTitle
            title="Logo Header (Maks. 4)"
            desc="Logo penyelenggara di pojok kanan atas siaran."
            action={
              <label
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-white ${
                  uploadingLogo || logos.length >= 4
                    ? 'bg-slate-700 opacity-60 cursor-not-allowed'
                    : 'bg-[#167BFF] hover:bg-blue-500 cursor-pointer'
                }`}
              >
                <Upload size={12} />
                {uploadingLogo ? 'Mengunggah...' : 'Tambah Logo'}
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingLogo || logos.length >= 4}
                  onChange={(e) => onUploadHeaderLogo?.(e)}
                  className="hidden"
                />
              </label>
            }
          />
          <div className="grid grid-cols-4 gap-2">
            {Array.from({ length: 4 }, (_, idx) => {
              const url = logos[idx]
              return url ? (
                <div
                  key={`logo-${idx}`}
                  className="relative flex h-16 items-center justify-center rounded-lg border border-white/10 bg-white p-2"
                >
                  <img src={url} alt={`Logo header ${idx + 1}`} className="max-h-full max-w-full object-contain" />
                  <button
                    type="button"
                    onClick={() => onRemoveHeaderLogo?.(idx)}
                    title="Hapus logo"
                    aria-label={`Hapus logo ${idx + 1}`}
                    className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-[#E11D23] text-white shadow cursor-pointer"
                  >
                    <Trash2 size={10} />
                  </button>
                </div>
              ) : (
                <div
                  key={`logo-empty-${idx}`}
                  className="flex h-16 items-center justify-center rounded-lg border border-dashed border-white/15 text-[10px] text-slate-500"
                >
                  Slot {idx + 1}
                </div>
              )
            })}
          </div>
        </section>

        <section className={CARD_CLASS}>
          <SectionTitle title="Sponsor Pojok (Corner Bug)" desc="Logo sponsor bergantian di pojok layar." />
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Posisi">
              <select
                value={sponsorBug.position || 'top-left'}
                onChange={(e) => onUpdateStage?.({ layers: { sponsorBug: { position: e.target.value } } })}
                className={INPUT_CLASS}
              >
                {BUG_POSITIONS.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Ganti Logo Tiap (detik)">
              <input
                type="number"
                min={5}
                max={120}
                value={sponsorBug.rotationSeconds || 18}
                onChange={(e) =>
                  onUpdateStage?.({
                    layers: {
                      sponsorBug: { rotationSeconds: Math.max(5, parseInt(e.target.value, 10) || 18) }
                    }
                  })
                }
                className={INPUT_CLASS}
              />
            </Field>
          </div>
        </section>
      </div>

      <section className={CARD_CLASS}>
        <form onSubmit={handleSponsorSubmit} className={SUBCARD_CLASS}>
          <div className="text-xs font-bold uppercase tracking-wider text-sky-300">
            {form.id ? 'Edit Sponsor' : 'Tambah Sponsor Baru'}
          </div>
          <input
            type="text"
            required
            value={form.name || ''}
            onChange={(e) => updateSponsorForm({ name: e.target.value })}
            placeholder="Nama Sponsor (mis. Eiger Adventure)"
            className={INPUT_CLASS}
          />
          <input
            type="text"
            value={form.tagline || ''}
            onChange={(e) => updateSponsorForm({ tagline: e.target.value })}
            placeholder="Tagline singkat (opsional)"
            className={INPUT_CLASS}
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={form.tier || 'official'}
              onChange={(e) => updateSponsorForm({ tier: e.target.value })}
              className={INPUT_CLASS}
            >
              <option value="title">Title Sponsor</option>
              <option value="official">Official Partner</option>
              <option value="partner">Supported By</option>
            </select>
            <select
              value={form.placement || 'all'}
              onChange={(e) => updateSponsorForm({ placement: e.target.value })}
              className={INPUT_CLASS}
            >
              <option value="all">Semua Slot</option>
              <option value="bug">Corner Bug saja</option>
              <option value="ticker">Teks Berjalan saja</option>
              <option value="bumper">Layar Jeda saja</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <span className="block text-[11px] text-slate-400">Unggah logo (PNG transparan disarankan) atau tempel URL:</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(e) => onChangeSponsorFile?.(e.target.files?.[0] || null)}
              className="w-full text-xs text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-[#167BFF]/20 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-sky-200"
            />
            {sponsorFile && <div className="truncate text-[11px] text-emerald-300">File: {sponsorFile.name}</div>}
            <input
              type="text"
              value={form.logo_url || ''}
              onChange={(e) => updateSponsorForm({ logo_url: e.target.value })}
              placeholder="Atau URL logo (/logo.jpeg atau https://...)"
              className={INPUT_CLASS}
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={savingSponsor}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#167BFF] hover:bg-blue-500 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
            >
              <Upload size={13} />
              {savingSponsor ? 'Menyimpan...' : form.id ? 'Simpan Perubahan' : 'Tambah Sponsor'}
            </button>
            {form.id && (
              <button
                type="button"
                onClick={() => onResetSponsorForm?.()}
                className="rounded-lg border border-white/15 bg-[#070B14] px-3 py-2 text-xs font-bold text-slate-300 hover:text-white cursor-pointer"
              >
                Batal
              </button>
            )}
          </div>
        </form>

        <div className="max-h-[300px] space-y-2 overflow-y-auto pr-1">
          {sponsors.length === 0 ? (
            <div className="rounded-lg border border-dashed border-white/15 py-6 text-center text-xs text-slate-500">
              Belum ada sponsor. Tambahkan logo agar tampil di pojok layar, teks berjalan & layar jeda.
            </div>
          ) : (
            sponsors.map((sp) => (
              <div
                key={sp.id}
                className={`flex items-center gap-3 rounded-lg border p-2.5 ${
                  Number(form.id) === Number(sp.id)
                    ? 'border-[#167BFF] bg-[#162747]'
                    : 'border-white/10 bg-[#101828]'
                }`}
              >
                <img
                  src={sp.logo_url}
                  alt={sp.name}
                  className="size-10 shrink-0 rounded-lg border border-white/10 bg-white object-contain p-1"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold text-white">{sp.name}</div>
                  <div className="truncate text-[11px] text-slate-400">
                    {sp.tier} • {sp.placement}
                    {!sp.is_active ? ' • Nonaktif' : ''}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onToggleSponsorActive?.(sp)}
                    title={sp.is_active ? 'Nonaktifkan sponsor' : 'Aktifkan sponsor'}
                    aria-label={sp.is_active ? 'Nonaktifkan sponsor' : 'Aktifkan sponsor'}
                    className={`rounded-lg p-1.5 cursor-pointer ${
                      sp.is_active
                        ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                        : 'bg-white/5 text-slate-500 hover:text-white'
                    }`}
                  >
                    {sp.is_active ? <Eye size={14} /> : <EyeOff size={14} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditSponsor?.(sp)}
                    title="Edit sponsor"
                    aria-label="Edit sponsor"
                    className="rounded-lg bg-sky-500/15 p-1.5 text-sky-300 hover:bg-sky-500/25 cursor-pointer"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSponsor?.(sp.id)}
                    title="Hapus sponsor"
                    aria-label="Hapus sponsor"
                    className="rounded-lg bg-red-500/15 p-1.5 text-red-300 hover:bg-red-500/25 cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  )

  // ---------- STEP 3: MUSIK LATAR ----------
  const renderMusicStep = () => (
    <section className={`${CARD_CLASS} max-w-3xl`}>
      <SectionTitle
        title="Musik Latar (No Copyright)"
        desc="Pilih lagu lalu tes putar. Musik ikut terkirim ke output siaran."
        action={
          onToggleBgmMonitorLocal && (
            <button
              type="button"
              onClick={onToggleBgmMonitorLocal}
              title="Dengarkan musik di perangkat ini juga"
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                bgmMonitorLocal
                  ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                  : 'border-white/10 bg-[#101828] text-slate-400 hover:text-white'
              }`}
            >
              {bgmMonitorLocal ? <Volume2 size={12} /> : <VolumeX size={12} />}
              {bgmMonitorLocal ? 'Monitor ON' : 'Monitor OFF'}
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {NO_COPYRIGHT_TRACKS.map((t) => {
          const active = bgmTrackId === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => selectTrack(t.id, { customUrl: '' })}
              className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left cursor-pointer transition-colors ${
                active
                  ? 'border-[#167BFF] bg-[#162747] text-white'
                  : 'border-white/[0.08] bg-[#101828] text-slate-300 hover:border-white/25 hover:text-white'
              }`}
            >
              <Music size={15} className={active ? 'text-sky-300 shrink-0' : 'text-slate-500 shrink-0'} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-bold">{t.title}</span>
                <span className="block truncate text-[11px] text-slate-400">
                  {t.genre} • {t.bpm} BPM
                </span>
              </span>
              {active && <Check size={14} className="shrink-0 text-sky-300" />}
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-2 items-center">
        <button
          type="button"
          onClick={() => selectTrack(bgmTrackId, { playing: !bgmPlaying })}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold text-white cursor-pointer ${
            bgmPlaying ? 'bg-[#E11D23] hover:bg-red-500' : 'bg-emerald-600 hover:bg-emerald-500'
          }`}
        >
          {bgmPlaying ? <Square size={12} /> : <Play size={12} />}
          {bgmPlaying ? 'Stop Musik' : 'Putar (Tes)'}
        </button>
        <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#101828] px-3 py-2">
          <Volume2 size={13} className="shrink-0 text-slate-400" />
          <input
            type="range"
            min={0}
            max={100}
            value={bgmVolume}
            aria-label="Volume musik"
            onChange={(e) => updateBgm({ volume: Number(e.target.value) / 100 })}
            className="w-full accent-[#167BFF]"
          />
          <span className="w-9 text-right text-[11px] font-bold tabular-nums text-slate-300">{bgmVolume}%</span>
        </div>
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
    </section>
  )

  // ---------- STEP 4: KAMERA ----------
  const renderCameraStep = () => (
    <section className={`${CARD_CLASS} max-w-3xl`}>
      <SectionTitle
        title="Input Kamera (Webcam / HDMI)"
        desc="Deteksi kamera yang tersambung ke komputer ini."
        action={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleDetectCameras}
              disabled={detectingCameras}
              className="rounded-lg border border-white/15 bg-[#101828] hover:border-white/30 px-3 py-1.5 text-xs font-semibold text-slate-200 cursor-pointer disabled:opacity-50"
            >
              {detectingCameras ? 'Mencari...' : 'Deteksi Kamera'}
            </button>
            <button
              type="button"
              onClick={() => updateCamera({ enabled: !cameraEnabled })}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-white cursor-pointer ${
                cameraEnabled ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-slate-700 hover:bg-slate-600'
              }`}
            >
              {cameraEnabled ? <Video size={12} /> : <VideoOff size={12} />}
              {cameraEnabled ? 'Kamera ON' : 'Kamera OFF'}
            </button>
          </div>
        }
      />

      {cameraDetectMsg && <div className="text-[11px] text-sky-300">{cameraDetectMsg}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <Field label="Kamera Utama / Kiri (Cam 1)">
          <select
            value={camera.deviceId || ''}
            onChange={(e) => {
              const dev = cameraDevices.find((d) => d.deviceId === e.target.value)
              updateCamera({ deviceId: e.target.value, deviceLabel: dev?.label || 'Kamera 1' })
            }}
            className={INPUT_CLASS}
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
            className={INPUT_CLASS}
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

      <Field label="URL IP Camera / MJPEG (opsional)">
        <input
          type="text"
          value={camera.streamUrl || ''}
          onChange={(e) => updateCamera({ streamUrl: e.target.value })}
          placeholder="Kosongkan jika pakai USB / Webcam"
          className={INPUT_CLASS}
        />
      </Field>

      <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={Boolean(camera.mirror)}
          onChange={(e) => updateCamera({ mirror: e.target.checked })}
          className="accent-[#167BFF]"
        />
        Cermin (Mirror)
      </label>

      <p className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2.5 text-xs text-amber-200">
        <strong>Tips:</strong> Jika kamera dimasukkan lewat <strong>Video Capture Device di OBS</strong>, biarkan{' '}
        <strong>Kamera OFF</strong> di sini agar latar layar siaran tetap transparan.
      </p>
    </section>
  )

  const STEP_RENDERERS = [renderEventStep, renderSponsorStep, renderMusicStep, renderCameraStep]

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0F172A] px-4 py-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300">Persiapan Sebelum Siaran</div>
          <h2 className="text-base font-bold text-white">Setup Awal Broadcast</h2>
          <p className="text-xs text-slate-400">
            Atur sekali di sini, lalu masuk ke layar Live yang bersih. Semua bisa diubah lagi lewat tombol Setup Awal.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {savedFlash && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
              <Check size={12} /> {savedFlash}
            </span>
          )}
          <button
            type="button"
            onClick={() => onEnterLiveBroadcast?.()}
            className="rounded-lg border border-white/15 bg-[#101828] px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
          >
            Lewati ke Broadcast
          </button>
        </div>
      </div>

      {/* Step tabs */}
      <nav aria-label="Langkah setup" className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {STEPS.map((s, idx) => {
          const Icon = s.icon
          const active = idx === stepIdx
          const done = idx < stepIdx
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setStepIdx(idx)}
              aria-current={active ? 'step' : undefined}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left cursor-pointer transition-all ${
                active
                  ? 'border-[#167BFF] bg-[#162747] text-white shadow-[0_0_16px_rgba(22,123,255,0.22)]'
                  : 'border-white/[0.08] bg-[#101828] text-slate-400 hover:border-white/25 hover:text-white'
              }`}
            >
              <span
                className={`flex size-7 shrink-0 items-center justify-center rounded-full ${
                  active ? 'bg-[#167BFF] text-white' : done ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/5'
                }`}
              >
                {done ? <Check size={14} /> : <Icon size={14} />}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-bold">{s.label}</span>
                <span className="block truncate text-[11px] text-slate-500">{s.hint}</span>
              </span>
            </button>
          )
        })}
      </nav>

      {/* Step content */}
      <div>{STEP_RENDERERS[stepIdx]()}</div>

      {/* Footer navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0F172A] px-4 py-3">
        <button
          type="button"
          onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
          disabled={stepIdx === 0}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#101828] px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ArrowLeft size={13} /> Kembali
        </button>
        <span className="text-[11px] text-slate-500">
          Langkah {stepIdx + 1} dari {STEPS.length}: {step.label.replace(/^\d+\.\s*/, '')}
        </span>
        <div className="flex items-center gap-2">
          {!isLastStep && (
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.min(STEPS.length - 1, i + 1))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#167BFF]/50 bg-[#167BFF]/15 px-3 py-2 text-xs font-bold text-sky-200 hover:bg-[#167BFF]/25 cursor-pointer"
            >
              Lanjut <ArrowRight size={13} />
            </button>
          )}
          <button
            type="button"
            onClick={() => onEnterLiveBroadcast?.()}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold text-white cursor-pointer ${
              isLastStep
                ? 'bg-[#E11D23] hover:bg-red-500 shadow-[0_0_18px_rgba(225,29,35,0.35)]'
                : 'bg-[#167BFF] hover:bg-blue-500'
            }`}
          >
            Masuk ke Live Broadcast <ArrowRight size={13} />
          </button>
        </div>
      </div>
    </div>
  )
}

export default StudioPreFlightSetup
