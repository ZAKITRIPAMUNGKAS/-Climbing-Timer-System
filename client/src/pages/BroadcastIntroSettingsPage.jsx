import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ImagePlus, RotateCcw, Save } from 'lucide-react'
import { BroadcastOpeningSlate, OPENING_LOOP_SECONDS, OPENING_PHOTOS } from '../components/broadcast-stage/BroadcastOpeningSlate'

const ENDPOINT = '/api/broadcast/opening'
const MAX_PHOTO_MB = 4
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const PHOTO_LABELS = ['Foto pembuka', 'Foto sorotan', 'Foto penutup']
const TEXT_GROUPS = [
  ['Judul acara', [['eyebrow', 'Nama seri', 50], ['headline', 'Judul utama', 66], ['subheadline', 'Subjudul', 100]]],
  ['Sorotan kompetisi', [['spotlightLabel', 'Label kategori', 50], ['spotlightTitle', 'Judul sorotan', 66], ['spotlightSubtitle', 'Keterangan sorotan', 100]]],
  ['Informasi acara', [['venue', 'Lokasi', 72], ['dateLabel', 'Tanggal atau label acara', 36], ['ctaBadge', 'Teks penutup', 64]]]
]
const THEMES = [
  ['cobalt-rush', 'Cobalt Rush'], ['championship-gold', 'Championship Gold'],
  ['midnight-neon', 'Midnight Neon'], ['clean-studio', 'Clean Studio']
]
const fieldClass = 'mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2538EB]'
const quietButton = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2538EB] disabled:opacity-50'

async function requestJson(url, options) {
  const response = await fetch(url, options)
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) throw new Error(data?.error || 'Permintaan gagal. Coba lagi.')
  return data
}

export default function BroadcastIntroSettingsPage() {
  const [saved, setSaved] = useState(null)
  const [draft, setDraft] = useState(null)
  const [assets, setAssets] = useState(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [previewRun, setPreviewRun] = useState(0)
  const [uploading, setUploading] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const dirty = saved !== draft && JSON.stringify(saved) !== JSON.stringify(draft)
  const busy = saving || uploading !== null

  useEffect(() => {
    const controller = new AbortController()
    const options = { signal: controller.signal, cache: 'no-store' }
    Promise.all([
      requestJson(ENDPOINT, options),
      requestJson('/api/broadcast/state', options),
      requestJson('/api/broadcast/sponsors?active=true', options)
    ]).then(([config, stage, sponsors]) => {
      setSaved(config)
      setDraft(config)
      setAssets({ branding: stage.branding, sponsors })
    }).catch((failure) => {
      if (!controller.signal.aborted) setError(failure.message)
    })
    return () => controller.abort()
  }, [loadAttempt])

  useEffect(() => {
    if (!dirty) return
    const warn = (event) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  function edit(key, value) {
    setNotice('')
    setDraft((current) => ({ ...current, [key]: value }))
  }

  function changePhoto(index, url) {
    setNotice('')
    setDraft((current) => ({ ...current, photos: current.photos.map((photo, slot) => slot === index ? url : photo) }))
  }

  async function uploadPhoto(index, file) {
    if (!file) return
    setError('')
    setNotice('')
    if (!PHOTO_TYPES.includes(file.type) || file.size > MAX_PHOTO_MB * 1024 * 1024) {
      setError('Pilih foto JPG, PNG, atau WebP dengan ukuran maksimal 4 MB.')
      return
    }
    setUploading(index)
    try {
      const body = new FormData()
      body.append('image', file)
      const { url } = await requestJson(`${ENDPOINT}/photo`, { method: 'POST', body })
      changePhoto(index, url)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setUploading(null)
    }
  }

  async function save(event) {
    event.preventDefault()
    if (!draft.headline.trim()) {
      setError('Isi judul utama sebelum menyimpan.')
      return
    }
    setError('')
    setNotice('')
    setSaving(true)
    try {
      const config = await requestJson(ENDPOINT, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft)
      })
      setSaved(config)
      setDraft(config)
      setNotice('Tersimpan. Perubahan dipakai saat Opening ditayangkan berikutnya.')
    } catch (failure) {
      setError(failure.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="mx-auto max-w-[1440px] space-y-6 px-4 py-5 text-slate-900 sm:px-6">
      <header>
        <Link to="/dashboard/broadcast-control" className="inline-flex items-center gap-1.5 rounded text-sm font-semibold text-[#2538EB] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
          <ArrowLeft size={16} aria-hidden="true" /> Broadcast Studio
        </Link>
        <h1 className="mt-3 text-3xl font-bold tracking-tight">Pengaturan Intro</h1>
        <p className="mt-1 text-sm text-slate-600">Edit Opening tanpa mengubah tampilan yang sedang tayang.</p>
      </header>
      {!draft ? (
        error ? <div className="space-y-3"><p role="alert" className="text-sm text-red-800">Pengaturan tidak dapat dimuat: {error}</p><button type="button" className={quietButton} onClick={() => { setError(''); setLoadAttempt((n) => n + 1) }}>Muat ulang</button></div>
          : <p role="status" className="text-sm text-slate-600">Memuat pengaturan intro…</p>
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.12fr)_minmax(320px,1fr)]">
          <section aria-label="Pratinjau Opening" className="min-w-0 self-start overflow-hidden rounded-xl border border-slate-800 bg-[#0b101e] text-white xl:sticky xl:top-3">
            <div className="relative aspect-video w-full overflow-hidden">
              <BroadcastOpeningSlate key={previewRun} intro={draft} branding={assets.branding} sponsors={assets.sponsors} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/15 px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold">Pratinjau Opening</h2>
                <p className="text-xs text-slate-300">16:9 · Loop {OPENING_LOOP_SECONDS} detik · Tidak tayang</p>
              </div>
              <button type="button" onClick={() => setPreviewRun((n) => n + 1)} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-500 px-3 text-sm font-semibold hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
                <RotateCcw size={15} aria-hidden="true" /> Putar ulang
              </button>
            </div>
          </section>
          <form onSubmit={save} className="min-w-0 rounded-xl border border-slate-200 bg-white">
            <fieldset disabled={busy} className="min-w-0 divide-y divide-slate-200">
              <section className="p-4 sm:p-5">
                <h2 className="font-semibold">Foto tiap adegan</h2>
                <p className="mt-1 text-sm text-slate-600">JPG, PNG, atau WebP · maksimal 4 MB per foto.</p>
                <div className="mt-3 divide-y divide-slate-200">
                  {PHOTO_LABELS.map((label, index) => (
                    <div key={label} className="flex flex-wrap items-center gap-3 py-3">
                      <img src={draft.photos[index] || OPENING_PHOTOS[index]} alt="" width="112" height="63" className="aspect-video w-24 shrink-0 rounded-md bg-slate-100 object-cover" />
                      <div className="min-w-0 grow">
                        <div className="text-sm font-semibold">{label}</div>
                        <p className="text-xs text-slate-600">{uploading === index ? 'Mengunggah…' : draft.photos[index] ? 'Foto kustom' : 'Foto bawaan'}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className={`${quietButton} cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#2538EB]`}>
                          <ImagePlus size={16} aria-hidden="true" /> Ganti
                          <input className="sr-only" type="file" accept={PHOTO_TYPES.join(',')} aria-label={`Ganti ${label.toLowerCase()}`} onChange={(event) => { const { files } = event.currentTarget; const file = files[0]; event.currentTarget.value = ''; uploadPhoto(index, file) }} />
                        </label>
                        {draft.photos[index] && <button type="button" className="min-h-10 rounded px-2 text-sm font-semibold text-[#2538EB] hover:underline focus-visible:outline" aria-label={`Pakai ${label.toLowerCase()} bawaan`} onClick={() => changePhoto(index, null)}>Pakai bawaan</button>}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
              {TEXT_GROUPS.map(([heading, fields]) => (
                <section key={heading} className="space-y-3 p-4 sm:p-5">
                  <h2 className="font-semibold">{heading}</h2>
                  {fields.map(([key, label, max]) => (
                    <label key={key} className="block text-sm font-medium">
                      {label}
                      <input required={key === 'headline'} maxLength={max} value={draft[key]} onChange={(event) => edit(key, event.target.value)} className={fieldClass} />
                    </label>
                  ))}
                </section>
              ))}
              <section className="space-y-3 p-4 sm:p-5">
                <h2 className="font-semibold">Tampilan</h2>
                <label className="block text-sm font-medium">Tema warna
                  <select className={fieldClass} value={draft.theme} onChange={(event) => edit('theme', event.target.value)}>
                    {THEMES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                  </select>
                </label>
                <div className="flex flex-wrap gap-x-5 gap-y-3 text-sm">
                  <label className="inline-flex items-center gap-2"><input type="checkbox" checked={draft.showLogos} onChange={(event) => edit('showLogos', event.target.checked)} />Logo acara</label>
                  <label className="inline-flex items-center gap-2"><input type="checkbox" checked={draft.showSponsors} onChange={(event) => edit('showSponsors', event.target.checked)} />Logo sponsor</label>
                </div>
              </section>
            </fieldset>
            <footer className="sticky bottom-0 z-10 space-y-2 rounded-b-xl border-t border-slate-200 bg-white p-4 sm:px-5">
              {error && <p role="alert" className="text-sm font-medium text-red-800">{error}</p>}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p role="status" className="max-w-[33ch] text-sm text-slate-600">{notice || (dirty ? 'Perubahan belum disimpan.' : 'Belum ada perubahan.')}</p>
                <button type="submit" disabled={busy || !dirty} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#2538EB] px-4 text-sm font-semibold text-white hover:bg-[#1D2DC4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2538EB] disabled:bg-slate-200 disabled:text-slate-600">
                  <Save size={16} aria-hidden="true" />{saving ? 'Menyimpan…' : 'Simpan pengaturan'}
                </button>
              </div>
            </footer>
          </form>
        </div>
      )}
    </section>
  )
}
