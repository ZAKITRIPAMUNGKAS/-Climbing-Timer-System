import { useState, useEffect } from 'react'
import { Trophy, Plus, Edit, Trash2, Calendar, Upload, Users, Zap, Monitor } from 'lucide-react'
import ClimbersUploadModal from '../components/ClimbersUploadModal'
import { EventOverlayModal } from '../components/ObsOverlayLinks'
import PageHeader from '../components/admin/PageHeader'
import StatusBadge from '../components/admin/StatusBadge'

function CompetitionsManagementPage() {
  const [competitions, setCompetitions] = useState([])
  const [speedCompetitions, setSpeedCompetitions] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [uploadCompetition, setUploadCompetition] = useState(null)
  const [overlayEvent, setOverlayEvent] = useState(null)
  const [editingCompetition, setEditingCompetition] = useState(null)
  const [formData, setFormData] = useState({
    name: '',
    total_boulders: 4,
    status: 'active',
    type: 'boulder',
    location: '',
    event_date: '',
    logo_url: null,
    round: 'qualification'
  })

  useEffect(() => {
    fetchCompetitions()
  }, [])

  const fetchCompetitions = async () => {
    try {
      // Add timestamp to bypass browser cache
      const timestamp = new Date().getTime()
      const [boulderRes, speedRes] = await Promise.all([
        fetch(`/api/competitions?t=${timestamp}`, { cache: 'no-store' }),
        fetch(`/api/speed-competitions?t=${timestamp}`, { cache: 'no-store' })
      ])
      
      if (boulderRes.ok) {
        const data = await boulderRes.json()
        setCompetitions(data)
      }
      
      if (speedRes.ok) {
        const data = await speedRes.json()
        setSpeedCompetitions(data)
      }
      
      setLoading(false)
    } catch (error) {
      console.error('Error fetching competitions:', error)
      setLoading(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (saving) return
    const logoFile = e.currentTarget.elements.eventLogo.files[0]
    setSaving(true)
    try {
      const url = formData.type === 'boulder' 
        ? '/api/competitions' 
        : '/api/speed-competitions'
      
      const method = editingCompetition ? 'PUT' : 'POST'
      const endpoint = editingCompetition 
        ? `${url}/${editingCompetition.id}`
        : url

      // Prepare request body based on competition type
      // Normalize event_date to avoid timezone issues - ensure it's a plain YYYY-MM-DD string or null
      let normalizedEventDate = null
      if (formData.event_date && typeof formData.event_date === 'string' && formData.event_date.trim()) {
        const dateStr = formData.event_date.trim().split('T')[0]  // Extract only date part (YYYY-MM-DD)
        // Only set if it's a valid date format
        if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
          normalizedEventDate = dateStr
        }
      }

      let logoUrl = formData.logo_url
      if (logoFile) {
        if (!['image/png', 'image/jpeg'].includes(logoFile.type)) {
          throw new Error('Pilih file PNG atau JPEG untuk logo event.')
        }
        const upload = new FormData()
        upload.append('image', logoFile)
        const uploaded = await fetch('/api/upload-image', {
          method: 'POST',
          credentials: 'include',
          body: upload
        })
        const data = await uploaded.json()
        if (!uploaded.ok || !data.url) throw new Error(data.error || 'Gagal mengunggah logo event.')
        logoUrl = data.url
      }
      
      let requestBody
      if (formData.type === 'boulder') {
        requestBody = {
          name: formData.name,
          total_boulders: formData.total_boulders,
          status: formData.status,
          location: formData.location || null,
          event_date: normalizedEventDate,
          logo_url: logoUrl,
          round: formData.round || 'qualification'
        }
      } else {
        // Speed competition
        requestBody = {
          name: formData.name,
          status: formData.status,
          location: formData.location || null,
          event_date: normalizedEventDate,
          logo_url: logoUrl
        }
      }

      const response = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(requestBody)
      })

      if (response.ok) {
        // Close modal first
        setShowModal(false)
        setEditingCompetition(null)
        setFormData({ name: '', total_boulders: 4, status: 'active', type: 'boulder', location: '', event_date: '', logo_url: null, round: 'qualification' })
        
        // Then refresh data with a small delay to ensure backend cache is cleared
        await new Promise(resolve => setTimeout(resolve, 200))
        await fetchCompetitions()
        
        alert(editingCompetition ? 'Competition updated successfully!' : 'Competition created successfully!')
      } else {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error occurred' }))
        console.error('Error response:', errorData)
        const errorMessage = errorData.error || errorData.message || 'Failed to save competition'
        alert(`Error: ${errorMessage}${errorData.details ? '\n\nDetails: ' + JSON.stringify(errorData.details, null, 2) : ''}`)
      }
    } catch (error) {
      console.error('Error saving competition:', error)
      alert(`Failed to save competition: ${error.message || 'Network error'}`)
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (comp, type) => {
    setEditingCompetition({ ...comp, type })
    
    // Format event_date for date input (YYYY-MM-DD format)
    let formattedDate = ''
    if (comp.event_date) {
      if (typeof comp.event_date === 'string') {
        // Extract date part from ISO string or use as-is if already YYYY-MM-DD
        formattedDate = comp.event_date.split('T')[0].split(' ')[0]
      } else if (comp.event_date instanceof Date) {
        // Convert Date object to YYYY-MM-DD
        const year = comp.event_date.getFullYear()
        const month = String(comp.event_date.getMonth() + 1).padStart(2, '0')
        const day = String(comp.event_date.getDate()).padStart(2, '0')
        formattedDate = `${year}-${month}-${day}`
      }
    }
    
    setFormData({
      name: comp.name,
      total_boulders: comp.total_boulders || 4,
      status: comp.status,
      type: type,
      location: comp.location || '',
      event_date: formattedDate,
      logo_url: comp.logo_url || null,
      round: comp.round || 'qualification'
    })
    setShowModal(true)
  }

  const handleDelete = async (id, type) => {
    if (!confirm('Are you sure you want to delete this competition?')) return

    try {
      const url = type === 'boulder' 
        ? `/api/competitions/${id}` 
        : `/api/speed-competitions/${id}`
      
      const response = await fetch(url, {
        method: 'DELETE',
        credentials: 'include'
      })

      if (response.ok) {
        await fetchCompetitions()
        alert('Competition deleted successfully')
      } else {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error occurred' }))
        console.error('Error response:', errorData)
        const errorMessage = errorData.error || errorData.message || 'Failed to delete competition'
        alert(`Error: ${errorMessage}`)
      }
    } catch (error) {
      console.error('Error deleting competition:', error)
      alert(`Failed to delete competition: ${error.message || 'Network error'}`)
    }
  }

  const [generatingBracket, setGeneratingBracket] = useState(false)
  const [generatingNextRound, setGeneratingNextRound] = useState({})
  const [generatingFinal, setGeneratingFinal] = useState({})

  const handleGenerateBracket = async (competitionId) => {
    if (generatingBracket) return // Double-click protection
    
    if (!confirm('Generate bracket dari top 8 qualifikasi? (Bracket yang sudah ada akan dihapus jika ada)')) return

    setGeneratingBracket(true)
    try {
      const response = await fetch(`/api/speed-competitions/${competitionId}/generate-bracket`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ topCount: 8 })
      })

      const data = await response.json()

      if (response.ok) {
        alert(`Bracket berhasil dibuat! ${data.message}`)
        await fetchCompetitions()
      } else {
        alert(data.error || 'Failed to generate bracket')
      }
    } catch (error) {
      console.error('Error generating bracket:', error)
      alert('Failed to generate bracket')
    } finally {
      setGeneratingBracket(false)
    }
  }

  const handleGenerateNextRound = async (competitionId) => {
    if (generatingNextRound[competitionId]) return // Double-click protection
    
    if (!confirm('Generate round berikutnya (Semi Final / Final)?')) return

    setGeneratingNextRound(prev => ({ ...prev, [competitionId]: true }))
    try {
      const response = await fetch(`/api/speed-competitions/${competitionId}/generate-next-round`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include'
      })

      const data = await response.json()

      if (response.ok) {
        alert(`Round berikutnya berhasil dibuat! ${data.message}`)
        await fetchCompetitions()
      } else {
        alert(data.error || 'Failed to generate next round')
      }
    } catch (error) {
      console.error('Error generating next round:', error)
      alert('Failed to generate next round')
    } finally {
      setGeneratingNextRound(prev => ({ ...prev, [competitionId]: false }))
    }
  }

  const handleGenerateFinal = async (competitionId) => {
    if (generatingFinal[competitionId]) return // Double-click protection
    
    if (!confirm('Generate Final round dari top 8 kualifikasi? (Akan membuat competition baru untuk Final)')) return

    setGeneratingFinal(prev => ({ ...prev, [competitionId]: true }))
    try {
      const response = await fetch(`/api/competitions/${competitionId}/generate-final`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ topCount: 8 })
      })

      const data = await response.json()

      if (response.ok) {
        alert(`Final round berhasil dibuat!\n\n${data.message}\n\nCompetition: ${data.finalCompetition.name}`)
        await fetchCompetitions()
      } else {
        alert(data.error || 'Failed to generate final round')
      }
    } catch (error) {
      console.error('Error generating final round:', error)
      alert('Failed to generate final round')
    } finally {
      setGeneratingFinal(prev => ({ ...prev, [competitionId]: false }))
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Kelola Kompetisi"
          description="Atur daftar kejuaraan Boulder dan Speed beserta status perlombaan."
        />
        <div className="flex items-center justify-center h-64 rounded-xl border border-slate-200 bg-white">
          <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-[#1D4ED8]" />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kelola Kompetisi"
        description="Atur daftar kejuaraan Boulder dan Speed beserta status dan babak perlombaan."
        actions={
          <button
            type="button"
            onClick={() => {
              setEditingCompetition(null)
              setFormData({ name: '', total_boulders: 4, status: 'active', type: 'boulder', location: '', event_date: '', logo_url: null, round: 'qualification' })
              setShowModal(true)
            }}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-lg shadow-sm transition-all text-sm font-semibold cursor-pointer"
          >
            <Plus size={17} />
            <span>Tambah Kompetisi</span>
          </button>
        }
      />

      {/* Boulder Competitions */}
      <section className="admin-card rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Trophy size={18} className="text-slate-600" />
            <span>Kompetisi Boulder</span>
          </h2>
          <span className="text-xs font-medium text-slate-500 admin-num">
            {competitions.length} event
          </span>
        </div>

        {competitions.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-10">Belum ada kompetisi Boulder.</p>
        ) : (
          <div className="divide-y divide-slate-200">
            {competitions.map((comp) => {
              const roundLabel =
                comp.round === 'qualification'
                  ? 'Kualifikasi'
                  : comp.round === 'semifinal'
                    ? 'Semifinal'
                    : comp.round === 'final'
                      ? 'Final'
                      : comp.round
              return (
                <div
                  key={comp.id}
                  className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900 truncate">{comp.name}</h3>
                      <StatusBadge tone={comp.status === 'active' ? 'success' : 'neutral'}>
                        {comp.status === 'active' ? 'Aktif' : comp.status}
                      </StatusBadge>
                      {roundLabel && <StatusBadge tone="accent">{roundLabel}</StatusBadge>}
                    </div>
                    <p className="text-xs text-slate-600 admin-num">
                      {comp.total_boulders} jalur boulder
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
                    {comp.round === 'qualification' && (
                      <button
                        type="button"
                        onClick={() => handleGenerateFinal(comp.id)}
                        disabled={generatingFinal[comp.id]}
                        className="col-span-2 inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[36px] px-3 py-1.5 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Zap size={14} />
                        <span>{generatingFinal[comp.id] ? 'Memproses...' : 'Buat Final (Top 8 + Ties)'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setUploadCompetition({ id: comp.id, type: 'boulder', name: comp.name })
                        setShowUploadModal(true)
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                    >
                      <Upload size={14} />
                      <span>Unggah Peserta</span>
                    </button>
                    <a
                      href={`/dashboard/competitions/${comp.id}/climbers-photos`}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-medium rounded-lg transition-colors"
                    >
                      <Users size={14} />
                      <span>Foto</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setOverlayEvent({ type: 'boulder', competition: comp })}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                    >
                      <Monitor size={14} />
                      <span>OBS</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEdit(comp, 'boulder')}
                      aria-label={`Edit kompetisi ${comp.name}`}
                      className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                    >
                      <Edit size={14} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(comp.id, 'boulder')}
                      aria-label={`Hapus kompetisi ${comp.name}`}
                      className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 bg-white hover:bg-red-50 border border-red-200 text-red-700 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 size={14} />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Speed Competitions */}
      <section className="admin-card rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Calendar size={18} className="text-slate-600" />
            <span>Kompetisi Speed</span>
          </h2>
          <span className="text-xs font-medium text-slate-500 admin-num">
            {speedCompetitions.length} event
          </span>
        </div>

        {speedCompetitions.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-10">Belum ada kompetisi Speed.</p>
        ) : (
          <div className="divide-y divide-slate-200">
            {speedCompetitions.map((comp) => {
              const statusLabel =
                comp.status === 'qualification'
                  ? 'Kualifikasi'
                  : comp.status === 'finals'
                    ? 'Final'
                    : 'Selesai'
              const statusTone = comp.status === 'finished' ? 'neutral' : 'success'
              return (
                <div
                  key={comp.id}
                  className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900 truncate">{comp.name}</h3>
                      <StatusBadge tone={statusTone}>{statusLabel}</StatusBadge>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
                    {comp.status === 'qualification' && (
                      <button
                        type="button"
                        onClick={() => handleGenerateBracket(comp.id)}
                        disabled={generatingBracket}
                        className="col-span-2 inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[36px] px-3 py-1.5 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Zap size={14} />
                        <span>{generatingBracket ? 'Memproses...' : 'Buat Bracket'}</span>
                      </button>
                    )}
                    {comp.status === 'finals' && (
                      <button
                        type="button"
                        onClick={() => handleGenerateNextRound(comp.id)}
                        disabled={generatingNextRound[comp.id]}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Zap size={14} />
                        <span>{generatingNextRound[comp.id] ? 'Memproses...' : 'Babak Berikutnya'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setUploadCompetition({ id: comp.id, type: 'speed', name: comp.name })
                        setShowUploadModal(true)
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                    >
                      <Upload size={14} />
                      <span>Unggah Peserta</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setOverlayEvent({ type: 'speed', competition: comp })}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                    >
                      <Monitor size={14} />
                      <span>OBS</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEdit(comp, 'speed')}
                      aria-label={`Edit kompetisi ${comp.name}`}
                      className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                    >
                      <Edit size={14} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(comp.id, 'speed')}
                      aria-label={`Hapus kompetisi ${comp.name}`}
                      className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 bg-white hover:bg-red-50 border border-red-200 text-red-700 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 size={14} />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overscroll-contain">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 max-h-[90vh] overflow-y-auto overscroll-contain">
            <h3 className="text-xl font-bold text-gray-900 mb-4">
              {editingCompetition ? 'Edit Competition' : 'Add Competition'}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Competition Type
                </label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  disabled={!!editingCompetition}
                >
                  <option value="boulder">Boulder</option>
                  <option value="speed">Speed Climbing</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Competition Name
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              {formData.type === 'boulder' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Total Boulders
                  </label>
                  <input
                    type="number"
                    value={formData.total_boulders}
                    onChange={(e) => setFormData({ ...formData, total_boulders: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    min="1"
                    max="10"
                    required
                  />
                </div>
              )}
              {formData.type === 'speed' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="qualification">Qualification</option>
                    <option value="finals">Finals</option>
                    <option value="finished">Finished</option>
                  </select>
                </div>
              )}
              {formData.type === 'boulder' && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Round/Babak
                    </label>
                    <select
                      value={formData.round}
                      onChange={(e) => setFormData({ ...formData, round: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="qualification">Kualifikasi</option>
                      <option value="semifinal">Semifinal</option>
                      <option value="final">Final</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Status
                    </label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="active">Active</option>
                      <option value="finished">Finished</option>
                    </select>
                  </div>
                </>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Lokasi
                </label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="Contoh: Karanganyar"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tanggal Event
                </label>
                <input
                  type="date"
                  value={formData.event_date}
                  onChange={(e) => setFormData({ ...formData, event_date: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label htmlFor="competition-event-logo" className="block text-sm font-medium text-gray-700 mb-1">
                  Logo Event untuk PDF
                </label>
                <input
                  id="competition-event-logo"
                  name="eventLogo"
                  type="file"
                  accept=".png,.jpg,.jpeg"
                  disabled={saving}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
                <p className="mt-1 text-xs text-slate-600">PNG atau JPEG. Tanpa logo event, PDF hanya menampilkan logo FPTI.</p>
                {formData.logo_url && (
                  <div className="mt-2 flex items-center gap-3">
                    <img src={formData.logo_url} alt="Logo event saat ini" className="h-12 w-16 object-contain" />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setFormData({ ...formData, logo_url: null })}
                      className="text-sm text-red-700 underline"
                    >
                      Hapus logo
                    </button>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-3 pt-4">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  {saving ? 'Menyimpan...' : editingCompetition ? 'Update' : 'Create'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setShowModal(false)
                    setEditingCompetition(null)
                    setFormData({ name: '', total_boulders: 4, status: 'active', type: 'boulder', location: '', event_date: '', logo_url: null, round: 'qualification' })
                  }}
                  className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload Modal */}
      {showUploadModal && uploadCompetition && (
        <ClimbersUploadModal
          isOpen={showUploadModal}
          onClose={() => {
            setShowUploadModal(false)
            setUploadCompetition(null)
          }}
          competitionId={uploadCompetition.id}
          competitionType={uploadCompetition.type}
          onSuccess={() => {
            // Refresh competitions if needed
          }}
        />
      )}

      {/* OBS Overlay Links Modal */}
      <EventOverlayModal
        isOpen={!!overlayEvent}
        onClose={() => setOverlayEvent(null)}
        event={overlayEvent}
      />
    </div>
  )
}

export default CompetitionsManagementPage

