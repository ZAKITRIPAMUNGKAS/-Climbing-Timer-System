import { useState, useEffect, useMemo, useRef } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  ArrowLeft,
  Upload,
  Image as ImageIcon,
  X,
  CheckCircle,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Search,
  Images,
  Trash2
} from 'lucide-react'
import Swal from 'sweetalert2'
import DashboardLayout from '../components/DashboardLayout'

const MAX_PHOTO_SIZE = 5 * 1024 * 1024
const FILTERS = [
  { key: 'all', label: 'Semua' },
  { key: 'missing', label: 'Belum Ada Foto' },
  { key: 'has', label: 'Sudah Ada Foto' }
]

function photoSrc(photo) {
  if (!photo) return null
  return photo.startsWith('http') || photo.startsWith('data:') ? photo : `${window.location.origin}${photo}`
}

// "101.jpg" -> "101", "BIB-007_andi.png" -> "7"
function bibFromFilename(name) {
  const base = name.replace(/\.[^.]+$/, '')
  const match = base.match(/\d+/)
  return match ? String(parseInt(match[0], 10)) : null
}

function ClimbersPhotoManagementPage() {
  const { competitionId } = useParams()
  const [competition, setCompetition] = useState(null)
  const [climbers, setClimbers] = useState([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState({})
  const [selectedClimber, setSelectedClimber] = useState(null)
  const [selectedImage, setSelectedImage] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [modalError, setModalError] = useState('')
  const [banner, setBanner] = useState(null) // { type: 'success' | 'error' | 'warning', text }
  const [searchQuery, setSearchQuery] = useState('')
  const [filter, setFilter] = useState('all')

  // Batch upload state
  const [batchItems, setBatchItems] = useState([]) // { id, file, url, bib, error }
  const [batchDragActive, setBatchDragActive] = useState(false)
  const [batchUploading, setBatchUploading] = useState(false)
  const [batchResult, setBatchResult] = useState(null)
  const batchInputRef = useRef(null)
  const batchItemsRef = useRef([])
  const bannerTimerRef = useRef(null)

  useEffect(() => {
    if (competitionId) {
      fetchCompetition()
      fetchClimbers()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [competitionId])

  // Keep a ref in sync so unmount cleanup can revoke object URLs
  useEffect(() => {
    batchItemsRef.current = batchItems
  }, [batchItems])

  useEffect(() => {
    return () => {
      batchItemsRef.current.forEach((item) => URL.revokeObjectURL(item.url))
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current)
    }
  }, [])

  const showBanner = (type, text, autoHideMs = type === 'success' ? 4000 : 0) => {
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current)
    setBanner({ type, text })
    if (autoHideMs) {
      bannerTimerRef.current = setTimeout(() => setBanner(null), autoHideMs)
    }
  }

  const fetchCompetition = async () => {
    try {
      const response = await fetch(`/api/competitions/${competitionId}`)
      if (response.ok) {
        const data = await response.json()
        setCompetition(data)
      }
    } catch (error) {
      console.error('Error fetching competition:', error)
    }
  }

  const fetchClimbers = async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true)
      const response = await fetch(`/api/competitions/${competitionId}/climbers`)
      if (response.ok) {
        const data = await response.json()
        setClimbers(Array.isArray(data) ? data : [])
      } else {
        showBanner('error', 'Gagal memuat daftar peserta.')
      }
    } catch (error) {
      console.error('Error fetching climbers:', error)
      showBanner('error', 'Gagal memuat daftar peserta. Periksa koneksi server.')
    } finally {
      if (!silent) setLoading(false)
    }
  }

  // ---------- Single upload ----------
  const handleImageChange = (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setModalError('File harus berupa gambar (JPG/PNG/WebP).')
      return
    }
    if (file.size > MAX_PHOTO_SIZE) {
      setModalError('Ukuran file maksimal 5MB.')
      return
    }
    setModalError('')
    setSelectedImage(file)
    const reader = new FileReader()
    reader.onloadend = () => {
      setImagePreview(reader.result)
    }
    reader.readAsDataURL(file)
  }

  const handleUploadPhoto = async (climberId) => {
    if (!selectedImage) {
      setModalError('Pilih foto terlebih dahulu.')
      return
    }

    setUploading((prev) => ({ ...prev, [climberId]: true }))
    setModalError('')

    try {
      const formData = new FormData()
      formData.append('photo', selectedImage)

      const response = await fetch(`/api/competitions/${competitionId}/climbers/${climberId}/photo`, {
        method: 'PUT',
        credentials: 'include',
        body: formData
      })

      if (response.ok) {
        const name = selectedClimber?.name
        await fetchClimbers({ silent: true })
        closeUploadModal()
        showBanner('success', `Foto ${name || 'peserta'} berhasil diupload.`)
      } else {
        let errorData = {}
        try {
          errorData = await response.json()
        } catch {
          errorData = {}
        }
        setModalError(errorData.error || 'Gagal upload foto.')
      }
    } catch (error) {
      console.error('Error uploading photo:', error)
      setModalError(`Gagal upload foto: ${error.message}`)
    } finally {
      setUploading((prev) => ({ ...prev, [climberId]: false }))
    }
  }

  const handleDeletePhoto = async (climber) => {
    const result = await Swal.fire({
      title: 'Hapus foto?',
      text: `Foto ${climber.name} (BIB ${climber.bib_number}) akan dihapus.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#6b7280',
      confirmButtonText: 'Ya, Hapus',
      cancelButtonText: 'Batal'
    })
    if (!result.isConfirmed) return

    try {
      const response = await fetch(`/api/competitions/${competitionId}/climbers/${climber.id}/photo`, {
        method: 'DELETE',
        credentials: 'include'
      })

      if (response.ok) {
        await fetchClimbers({ silent: true })
        showBanner('success', `Foto ${climber.name} berhasil dihapus.`)
      } else {
        let errorData = {}
        try {
          errorData = await response.json()
        } catch {
          errorData = {}
        }
        showBanner('error', errorData.error || 'Gagal menghapus foto.')
      }
    } catch (error) {
      console.error('Error deleting photo:', error)
      showBanner('error', `Gagal menghapus foto: ${error.message}`)
    }
  }

  const openUploadModal = (climber) => {
    setSelectedClimber(climber)
    setSelectedImage(null)
    setModalError('')
    setImagePreview(photoSrc(climber.photo))
  }

  const closeUploadModal = () => {
    setSelectedClimber(null)
    setSelectedImage(null)
    setImagePreview(null)
    setModalError('')
  }

  // ---------- Search / filter / progress ----------
  const withPhotoCount = useMemo(() => climbers.filter((c) => c.photo).length, [climbers])

  const visibleClimbers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return climbers.filter((c) => {
      if (filter === 'missing' && c.photo) return false
      if (filter === 'has' && !c.photo) return false
      if (!q) return true
      return (
        c.name?.toLowerCase().includes(q) ||
        c.bib_number?.toString().includes(q) ||
        c.team?.toLowerCase().includes(q)
      )
    })
  }, [climbers, searchQuery, filter])

  const filterCounts = {
    all: climbers.length,
    missing: climbers.length - withPhotoCount,
    has: withPhotoCount
  }
  const progressPct = climbers.length ? Math.round((withPhotoCount / climbers.length) * 100) : 0

  // ---------- Batch upload by BIB ----------
  const climbersByBib = useMemo(() => {
    const map = new Map()
    climbers.forEach((c) => {
      const key = String(parseInt(c.bib_number, 10))
      if (key !== 'NaN') map.set(key, c)
    })
    return map
  }, [climbers])

  const batchPreview = useMemo(() => {
    const bibCounts = new Map()
    batchItems.forEach((item) => {
      if (item.bib && !item.error) bibCounts.set(item.bib, (bibCounts.get(item.bib) || 0) + 1)
    })
    return batchItems.map((item) => {
      const climber = item.bib ? climbersByBib.get(item.bib) : null
      let status = 'matched'
      if (item.error) status = 'invalid'
      else if (!item.bib) status = 'no-bib'
      else if (!climber) status = 'unmatched'
      else if (bibCounts.get(item.bib) > 1) status = 'duplicate'
      return { ...item, climber, status }
    })
  }, [batchItems, climbersByBib])

  const batchMatched = batchPreview.filter((i) => i.status === 'matched')
  const batchReplacing = batchMatched.filter((i) => i.climber?.photo).length
  const batchProblems = batchPreview.length - batchMatched.length

  const addBatchFiles = (fileList) => {
    const files = Array.from(fileList || [])
    if (files.length === 0) return
    setBatchResult(null)
    const next = files.map((file, idx) => {
      let error = null
      if (!file.type.startsWith('image/')) error = 'Bukan file gambar'
      else if (file.size > MAX_PHOTO_SIZE) error = 'Lebih dari 5MB'
      return {
        id: `${Date.now()}-${idx}-${file.name}`,
        file,
        url: URL.createObjectURL(file),
        bib: bibFromFilename(file.name),
        error
      }
    })
    setBatchItems((prev) => [...prev, ...next])
    if (batchInputRef.current) batchInputRef.current.value = ''
  }

  const removeBatchItem = (id) => {
    setBatchItems((prev) => {
      const target = prev.find((i) => i.id === id)
      if (target) URL.revokeObjectURL(target.url)
      return prev.filter((i) => i.id !== id)
    })
  }

  const clearBatch = () => {
    batchItems.forEach((i) => URL.revokeObjectURL(i.url))
    setBatchItems([])
    setBatchResult(null)
    if (batchInputRef.current) batchInputRef.current.value = ''
  }

  const handleBatchDrag = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') setBatchDragActive(true)
    else if (e.type === 'dragleave') setBatchDragActive(false)
  }

  const handleBatchDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setBatchDragActive(false)
    addBatchFiles(e.dataTransfer.files)
  }

  const handleBatchUpload = async () => {
    if (batchMatched.length === 0) {
      showBanner('warning', 'Tidak ada foto yang cocok dengan BIB peserta. Periksa nama file (contoh: 101.jpg).')
      return
    }

    if (batchProblems > 0 || batchReplacing > 0) {
      const lines = []
      if (batchReplacing > 0) lines.push(`${batchReplacing} foto akan menggantikan foto yang sudah ada.`)
      if (batchProblems > 0) lines.push(`${batchProblems} file tidak cocok/bermasalah dan akan dilewati.`)
      const confirmResult = await Swal.fire({
        title: `Upload ${batchMatched.length} foto?`,
        text: lines.join(' '),
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#1D4ED8',
        cancelButtonColor: '#6b7280',
        confirmButtonText: 'Ya, Upload',
        cancelButtonText: 'Batal'
      })
      if (!confirmResult.isConfirmed) return
    }

    setBatchUploading(true)
    setBatchResult(null)
    try {
      const formData = new FormData()
      batchMatched.forEach((item) => formData.append('photos', item.file, item.file.name))

      const response = await fetch(`/api/competitions/${competitionId}/climbers/photos/bulk-match`, {
        method: 'POST',
        credentials: 'include',
        body: formData
      })

      let data = {}
      try {
        data = await response.json()
      } catch {
        data = {}
      }

      if (!response.ok) {
        setBatchResult({ success: false, message: data.error || `Upload batch gagal (HTTP ${response.status}).` })
        return
      }

      const matchedCount = data.matched ?? data.updated ?? data.uploaded ?? (Array.isArray(data.results) ? data.results.filter((r) => r.success !== false).length : batchMatched.length)
      const unmatchedList = Array.isArray(data.unmatched) ? data.unmatched : []
      const errorList = Array.isArray(data.errors) ? data.errors : []
      setBatchResult({
        success: true,
        message: data.message || `${matchedCount} foto berhasil dipasang.`,
        unmatched: unmatchedList,
        errors: errorList
      })
      batchItems.forEach((i) => URL.revokeObjectURL(i.url))
      setBatchItems([])
      await fetchClimbers({ silent: true })
      showBanner('success', data.message || `${matchedCount} foto berhasil dipasang lewat batch upload.`)
    } catch (error) {
      console.error('Error batch uploading photos:', error)
      setBatchResult({ success: false, message: `Upload batch gagal: ${error.message}` })
    } finally {
      setBatchUploading(false)
    }
  }

  const statusBadge = (item) => {
    switch (item.status) {
      case 'matched':
        return item.climber?.photo ? (
          <span className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">Ganti foto</span>
        ) : (
          <span className="text-xs font-semibold text-green-700 bg-green-50 border border-green-200 rounded-full px-2 py-0.5">Cocok</span>
        )
      case 'duplicate':
        return <span className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-full px-2 py-0.5">BIB ganda</span>
      case 'unmatched':
        return <span className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-full px-2 py-0.5">BIB tidak ada</span>
      case 'no-bib':
        return <span className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-full px-2 py-0.5">Tanpa angka BIB</span>
      default:
        return <span className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-full px-2 py-0.5">{item.error}</span>
    }
  }

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
        </div>
      </DashboardLayout>
    )
  }

  const bannerStyles = {
    success: 'bg-green-50 border-green-200 text-green-800',
    error: 'bg-red-50 border-red-200 text-red-700',
    warning: 'bg-amber-50 border-amber-200 text-amber-800'
  }
  const BannerIcon = banner?.type === 'success' ? CheckCircle2 : banner?.type === 'warning' ? AlertTriangle : AlertCircle

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link
              to="/dashboard/competitions"
              aria-label="Kembali"
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft size={20} className="text-gray-600" />
            </Link>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Foto Peserta</h2>
              <p className="text-sm text-gray-600">
                {competition?.name || 'Kompetisi'}
              </p>
            </div>
          </div>

          {/* Progress counter */}
          <div className="sm:w-64">
            <div className="flex items-center justify-between text-sm mb-1">
              <span className="font-semibold text-gray-900">
                {withPhotoCount}/{climbers.length} foto terpasang
              </span>
              <span className="text-gray-500">{progressPct}%</span>
            </div>
            <div className="h-2 bg-gray-200 rounded-full overflow-hidden" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
              <div
                className={`h-full rounded-full transition-all ${progressPct === 100 ? 'bg-green-500' : 'bg-blue-600'}`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Inline banner */}
        {banner && (
          <div role="status" className={`flex items-start gap-2 p-3 border rounded-lg text-sm ${bannerStyles[banner.type] || bannerStyles.error}`}>
            <BannerIcon size={18} className="shrink-0 mt-0.5" />
            <span className="flex-1">{banner.text}</span>
            <button type="button" onClick={() => setBanner(null)} aria-label="Tutup notifikasi" className="opacity-60 hover:opacity-100">
              <X size={16} />
            </button>
          </div>
        )}

        {/* Batch Upload by BIB */}
        <section className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <Images size={20} className="text-blue-600" />
                Batch Upload Foto by BIB
              </h3>
              <p className="text-sm text-gray-600">
                Beri nama file sesuai nomor BIB (contoh: <code className="font-mono">101.jpg</code> → BIB 101), lalu pilih atau drop banyak foto sekaligus.
              </p>
            </div>
            {batchItems.length > 0 && (
              <button
                type="button"
                onClick={clearBatch}
                disabled={batchUploading}
                className="text-sm font-medium text-gray-600 hover:text-red-600 disabled:opacity-50"
              >
                Kosongkan
              </button>
            )}
          </div>

          <div
            className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
              batchDragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300 bg-gray-50'
            }`}
            onDragEnter={handleBatchDrag}
            onDragOver={handleBatchDrag}
            onDragLeave={handleBatchDrag}
            onDrop={handleBatchDrop}
          >
            <Upload className="mx-auto mb-2 text-gray-400" size={32} />
            <p className="text-sm text-gray-600 mb-3">Drag & drop banyak foto di sini (JPG/PNG/WebP, maks. 5MB per foto)</p>
            <input
              ref={batchInputRef}
              id="batch-photo-input"
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => addBatchFiles(e.target.files)}
            />
            <label
              htmlFor="batch-photo-input"
              className="inline-block px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer transition-colors text-sm font-semibold"
            >
              Pilih Foto
            </label>
          </div>

          {batchPreview.length > 0 && (
            <>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="px-2 py-1 rounded-full bg-green-50 text-green-700 border border-green-200 font-semibold">
                  {batchMatched.length} cocok
                </span>
                {batchReplacing > 0 && (
                  <span className="px-2 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-semibold">
                    {batchReplacing} mengganti foto lama
                  </span>
                )}
                {batchProblems > 0 && (
                  <span className="px-2 py-1 rounded-full bg-red-50 text-red-700 border border-red-200 font-semibold">
                    {batchProblems} dilewati
                  </span>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100">
                {batchPreview.map((item) => (
                  <div key={item.id} className={`flex items-center gap-3 p-2 ${item.status === 'matched' ? '' : 'bg-red-50/40'}`}>
                    <img src={item.url} alt="" className="w-10 h-10 rounded object-cover bg-gray-100 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-gray-900 truncate">{item.file.name}</div>
                      <div className="text-xs text-gray-500 truncate">
                        {item.bib ? `BIB ${item.bib}` : 'BIB tidak terbaca'}
                        {item.climber && ` → ${item.climber.name}${item.climber.team ? ` • ${item.climber.team}` : ''}`}
                      </div>
                    </div>
                    {statusBadge(item)}
                    <button
                      type="button"
                      onClick={() => removeBatchItem(item.id)}
                      disabled={batchUploading}
                      aria-label={`Hapus ${item.file.name} dari daftar`}
                      className="p-1.5 text-gray-400 hover:text-red-600 rounded disabled:opacity-50"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleBatchUpload}
                  disabled={batchUploading || batchMatched.length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {batchUploading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white"></div>
                      Mengupload...
                    </>
                  ) : (
                    <>
                      <Upload size={16} />
                      Upload {batchMatched.length} Foto
                    </>
                  )}
                </button>
              </div>
            </>
          )}

          {batchResult && (
            <div
              className={`p-3 border rounded-lg text-sm ${
                batchResult.success ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              <div className="flex items-start gap-2">
                {batchResult.success ? <CheckCircle2 size={18} className="shrink-0 mt-0.5" /> : <AlertCircle size={18} className="shrink-0 mt-0.5" />}
                <span>{batchResult.message}</span>
              </div>
              {batchResult.unmatched?.length > 0 && (
                <p className="mt-2 text-xs">
                  Tidak cocok di server: {batchResult.unmatched.map((u) => (typeof u === 'string' ? u : u.filename || u.file || JSON.stringify(u))).join(', ')}
                </p>
              )}
              {batchResult.errors?.length > 0 && (
                <p className="mt-1 text-xs">
                  Error: {batchResult.errors.map((u) => (typeof u === 'string' ? u : u.error || u.message || JSON.stringify(u))).join('; ')}
                </p>
              )}
            </div>
          )}
        </section>

        {/* Search + filter */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-gray-200 bg-white p-1" role="tablist" aria-label="Filter foto">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={filter === f.key}
                onClick={() => setFilter(f.key)}
                className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                  filter === f.key ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                {f.label} <span className={filter === f.key ? 'opacity-80' : 'text-gray-400'}>({filterCounts[f.key]})</span>
              </button>
            ))}
          </div>
          <div className="relative md:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              aria-label="Cari peserta"
              placeholder="Cari nama atau BIB..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Climbers Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {visibleClimbers.map((climber) => (
            <div
              key={climber.id}
              className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md transition-shadow"
            >
              {/* Photo Preview */}
              <div className="relative w-full aspect-square mb-3 rounded-lg overflow-hidden bg-gray-100 border border-gray-200">
                {climber.photo ? (
                  <>
                    <img
                      src={photoSrc(climber.photo)}
                      alt={climber.name}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.target.style.display = 'none'
                        if (e.target.nextElementSibling) e.target.nextElementSibling.style.display = 'flex'
                      }}
                    />
                    <div className="hidden absolute inset-0 bg-gray-200 items-center justify-center">
                      <ImageIcon size={48} className="text-gray-400" />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeletePhoto(climber)}
                      className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors"
                      title="Hapus foto"
                      aria-label={`Hapus foto ${climber.name}`}
                    >
                      <X size={14} />
                    </button>
                  </>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-1">
                    <ImageIcon size={48} className="text-gray-400" />
                    <span className="text-xs text-gray-400">Belum ada foto</span>
                  </div>
                )}
              </div>

              {/* Climber Info */}
              <div className="text-center mb-3">
                <div className="font-semibold text-gray-900 mb-1">{climber.name}</div>
                <div className="text-sm text-gray-600">
                  Bib: {climber.bib_number} {climber.team && `• ${climber.team}`}
                </div>
              </div>

              {/* Upload Button */}
              <button
                type="button"
                onClick={() => openUploadModal(climber)}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
              >
                <Upload size={16} />
                {climber.photo ? 'Ganti Foto' : 'Upload Foto'}
              </button>
            </div>
          ))}
        </div>

        {climbers.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            Belum ada peserta. Tambahkan peserta terlebih dahulu di halaman Data Peserta.
          </div>
        )}
        {climbers.length > 0 && visibleClimbers.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            Tidak ada peserta yang sesuai dengan filter/pencarian.
          </div>
        )}

        {/* Upload Modal */}
        {selectedClimber && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overscroll-contain">
            <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 max-h-[90vh] overflow-y-auto overscroll-contain">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-gray-900">
                  Upload Foto - {selectedClimber.name}
                </h3>
                <button
                  type="button"
                  onClick={closeUploadModal}
                  aria-label="Tutup"
                  className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <X size={20} className="text-gray-600" />
                </button>
              </div>

              {/* Image Preview */}
              {imagePreview && (
                <div className="mb-4">
                  <div className="relative w-full aspect-square rounded-lg overflow-hidden bg-gray-100 border border-gray-200">
                    <img
                      src={imagePreview}
                      alt="Preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              )}

              {/* File Input */}
              <div className="mb-4">
                <label htmlFor="single-photo-input" className="block text-sm font-medium text-gray-700 mb-2">
                  Pilih Foto
                </label>
                <input
                  id="single-photo-input"
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Format: JPG, PNG. Maksimal 5MB
                </p>
              </div>

              {modalError && (
                <div role="alert" className="mb-4 flex items-start gap-2 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
                  <AlertCircle size={18} className="shrink-0 mt-0.5" />
                  <span>{modalError}</span>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={closeUploadModal}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => handleUploadPhoto(selectedClimber.id)}
                  disabled={!selectedImage || uploading[selectedClimber.id]}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {uploading[selectedClimber.id] ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white"></div>
                      Uploading...
                    </>
                  ) : (
                    <>
                      <CheckCircle size={16} />
                      Upload
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}

export default ClimbersPhotoManagementPage
