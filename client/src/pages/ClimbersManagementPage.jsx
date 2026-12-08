import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search, Edit, Trash2, User, Users, Trophy, Building2, Hash, FileSpreadsheet, Copy, Image as ImageIcon, CheckCircle2, AlertCircle, X } from 'lucide-react'
import Swal from 'sweetalert2'
import ClimbersUploadModal from '../components/ClimbersUploadModal'
import PageHeader from '../components/admin/PageHeader'
import StatusBadge from '../components/admin/StatusBadge'
import EmptyState from '../components/admin/EmptyState'

function ClimbersManagementPage() {
  const [competitions, setCompetitions] = useState([])
  const [selectedCompetition, setSelectedCompetition] = useState(null)
  const [climbers, setClimbers] = useState([])
  const [filteredClimbers, setFilteredClimbers] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [climbersLoading, setClimbersLoading] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [editingClimber, setEditingClimber] = useState(null)
  const [formData, setFormData] = useState({
    name: '',
    bib_number: '',
    team: ''
  })
  const [saving, setSaving] = useState(false)
  const [modalError, setModalError] = useState('')
  const [modalNotice, setModalNotice] = useState('')
  const [addedInSession, setAddedInSession] = useState(0)
  const nameInputRef = useRef(null)
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [showCopyModal, setShowCopyModal] = useState(false)
  const [copySourceKey, setCopySourceKey] = useState('')
  const [copyTeamsOnly, setCopyTeamsOnly] = useState(false)
  const [copying, setCopying] = useState(false)
  const [copyError, setCopyError] = useState('')

  useEffect(() => {
    fetchCompetitions()
  }, [])

  useEffect(() => {
    if (selectedCompetition) {
      fetchClimbers()
    } else {
      setClimbers([])
      setFilteredClimbers([])
    }
  }, [selectedCompetition])

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredClimbers(climbers)
    } else {
      const query = searchQuery.toLowerCase()
      setFilteredClimbers(
        climbers.filter(climber =>
          climber.name?.toLowerCase().includes(query) ||
          climber.bib_number?.toString().includes(query) ||
          climber.team?.toLowerCase().includes(query)
        )
      )
    }
  }, [searchQuery, climbers])

  const fetchCompetitions = async () => {
    try {
      setLoading(true)
      const [boulderRes, speedRes] = await Promise.all([
        fetch('/api/competitions'),
        fetch('/api/speed-competitions')
      ])
      
      const boulder = boulderRes.ok ? await boulderRes.json() : []
      const speed = speedRes.ok ? await speedRes.json() : []
      
      const allCompetitions = [
        ...boulder.map(c => ({ ...c, type: 'boulder' })),
        ...speed.map(c => ({ ...c, type: 'speed' }))
      ]
      
      setCompetitions(allCompetitions.sort((a, b) => {
        // Sort by name
        return (a.name || '').localeCompare(b.name || '')
      }))
    } catch (error) {
      console.error('Error fetching competitions:', error)
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'Gagal memuat data kompetisi'
      })
    } finally {
      setLoading(false)
    }
  }

  const fetchClimbers = async () => {
    if (!selectedCompetition) return
    
    try {
      setClimbersLoading(true)
      const url = selectedCompetition.type === 'speed'
        ? `/api/speed-competitions/${selectedCompetition.id}/climbers`
        : `/api/competitions/${selectedCompetition.id}/climbers`
      
      const response = await fetch(url)
      if (response.ok) {
        const data = await response.json()
        setClimbers(data)
        setFilteredClimbers(data)
      } else {
        throw new Error('Failed to fetch climbers')
      }
    } catch (error) {
      console.error('Error fetching climbers:', error)
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'Gagal memuat data peserta'
      })
    } finally {
      setClimbersLoading(false)
    }
  }

  const resetModalFeedback = () => {
    setModalError('')
    setModalNotice('')
    setAddedInSession(0)
  }

  const closeModal = () => {
    setShowModal(false)
    setEditingClimber(null)
    resetModalFeedback()
  }

  const focusNameInput = () => {
    // Wait for React to commit the new form state before focusing
    setTimeout(() => nameInputRef.current?.focus(), 0)
  }

  const handleAdd = () => {
    setEditingClimber(null)
    setFormData({
      name: '',
      bib_number: getNextBibNumber(),
      team: ''
    })
    resetModalFeedback()
    setShowModal(true)
    focusNameInput()
  }

  const handleEdit = (climber) => {
    setEditingClimber(climber)
    setFormData({
      name: climber.name || '',
      bib_number: climber.bib_number || '',
      team: climber.team || ''
    })
    resetModalFeedback()
    setShowModal(true)
    focusNameInput()
  }

  const getNextBibNumber = () => {
    if (climbers.length === 0) return 1
    const maxBib = Math.max(...climbers.map(c => parseInt(c.bib_number) || 0))
    return maxBib + 1
  }

  const handleSubmit = async ({ addAnother = false } = {}) => {
    if (saving) return
    setModalError('')
    setModalNotice('')

    if (!formData.name.trim()) {
      setModalError('Nama peserta wajib diisi.')
      nameInputRef.current?.focus()
      return
    }

    const bibValue = parseInt(formData.bib_number, 10)
    if (formData.bib_number === '' || Number.isNaN(bibValue) || bibValue < 1) {
      setModalError('Nomor BIB wajib diisi dengan angka minimal 1.')
      return
    }

    const duplicate = climbers.find(
      (c) => parseInt(c.bib_number, 10) === bibValue && (!editingClimber || c.id !== editingClimber.id)
    )
    if (duplicate) {
      setModalError(`BIB #${bibValue} sudah dipakai oleh ${duplicate.name}.`)
      return
    }

    try {
      setSaving(true)
      let url, method

      if (editingClimber) {
        // Update: Use appropriate endpoint based on competition type
        url = selectedCompetition.type === 'speed'
          ? `/api/speed-climbers/${editingClimber.id}`
          : `/api/climbers/${editingClimber.id}`
        method = 'PUT'
      } else {
        // Create: Use competition-specific endpoint
        url = selectedCompetition.type === 'speed'
          ? `/api/speed-competitions/${selectedCompetition.id}/climbers`
          : `/api/competitions/${selectedCompetition.id}/climbers`
        method = 'POST'
      }

      const savedName = formData.name.trim()
      const savedTeam = formData.team.trim()

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({
          name: savedName,
          bib_number: bibValue,
          team: savedTeam || null
        })
      })

      if (response.ok) {
        if (addAnother && !editingClimber) {
          // Rapid sequential entry: keep modal open, suggest next BIB, keep team, refocus name
          const currentMax = climbers.reduce((max, c) => Math.max(max, parseInt(c.bib_number, 10) || 0), 0)
          const nextBib = Math.max(currentMax, bibValue) + 1
          setFormData({ name: '', bib_number: nextBib, team: savedTeam })
          setAddedInSession((n) => n + 1)
          setModalNotice(`${savedName} (BIB #${bibValue}) tersimpan. Lanjut input peserta berikutnya.`)
          fetchClimbers()
          focusNameInput()
          return
        }

        Swal.fire({
          icon: 'success',
          title: 'Berhasil',
          text: editingClimber ? 'Data peserta berhasil diperbarui' : 'Peserta berhasil ditambahkan',
          timer: 2000,
          showConfirmButton: false
        })
        closeModal()
        fetchClimbers()
      } else {
        let errorBody = {}
        try {
          errorBody = await response.json()
        } catch {
          errorBody = {}
        }
        setModalError(errorBody.error || 'Gagal menyimpan data peserta.')
      }
    } catch (error) {
      console.error('Error saving climber:', error)
      setModalError('Terjadi kesalahan saat menyimpan data.')
    } finally {
      setSaving(false)
    }
  }

  const copySourceOptions = competitions.filter(
    (c) => !selectedCompetition || !(c.type === selectedCompetition.type && c.id === selectedCompetition.id)
  )

  const openCopyModal = () => {
    setCopySourceKey('')
    setCopyTeamsOnly(selectedCompetition.round === 'final' || selectedCompetition.status === 'finals')
    setCopyError('')
    setShowCopyModal(true)
  }

  const handleCopyFrom = async () => {
    const source = competitions.find((c) => `${c.type}-${c.id}` === copySourceKey)
    if (!source) {
      setCopyError('Pilih kompetisi sumber terlebih dahulu.')
      return
    }

    const url = selectedCompetition.type === 'speed'
      ? `/api/speed-competitions/${selectedCompetition.id}/climbers/copy-from`
      : `/api/competitions/${selectedCompetition.id}/climbers/copy-from`

    try {
      setCopying(true)
      setCopyError('')
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ sourceId: source.id, sourceType: source.type, teamsOnly: copyTeamsOnly })
      })

      let data = {}
      try {
        data = await response.json()
      } catch {
        data = {}
      }

      if (!response.ok) {
        setCopyError(data.error || 'Gagal menyalin peserta dari kompetisi sumber.')
        return
      }

      setShowCopyModal(false)
      fetchClimbers()
      if (copyTeamsOnly) {
        Swal.fire({
          icon: data.updated ? 'success' : 'info',
          title: data.updated ? 'Tim / Sekolah diperbarui' : 'Tidak ada tim yang dapat diisi',
          text: `${data.updated} Tim / Sekolah diisi. Daftar peserta tidak berubah.`
        })
        return
      }
      const parts = []
      if (data.inserted !== undefined) parts.push(`${data.inserted} peserta disalin`)
      if (data.skipped) parts.push(`${data.skipped} dilewati (sudah ada)`)
      Swal.fire({
        icon: 'success',
        title: 'Peserta disalin',
        text: data.message || parts.join(', ') || `Peserta dari ${source.name} berhasil disalin.`,
        timer: 2500,
        showConfirmButton: false
      })
    } catch (error) {
      console.error('Error copying climbers:', error)
      setCopyError('Terjadi kesalahan jaringan saat menyalin peserta.')
    } finally {
      setCopying(false)
    }
  }

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: 'Hapus Peserta?',
      text: 'Data peserta akan dihapus permanen',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#6b7280',
      confirmButtonText: 'Ya, Hapus',
      cancelButtonText: 'Batal'
    })

    if (!result.isConfirmed) return

    try {
      // Determine endpoint based on competition type
      const url = selectedCompetition.type === 'speed'
        ? `/api/speed-climbers/${id}`
        : `/api/climbers/${id}`
      
      const response = await fetch(url, {
        method: 'DELETE',
        credentials: 'include'
      })

      if (response.ok) {
        Swal.fire({
          icon: 'success',
          title: 'Berhasil',
          text: 'Peserta berhasil dihapus',
          timer: 2000,
          showConfirmButton: false
        })
        fetchClimbers()
      } else {
        const error = await response.json()
        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: error.error || 'Gagal menghapus peserta'
        })
      }
    } catch (error) {
      console.error('Error deleting climber:', error)
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'Terjadi kesalahan saat menghapus data'
      })
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data Peserta"
        description="Kelola daftar peserta lomba, nomor BIB, dan asal tim/sekolah per kompetisi."
        actions={
          <button
            type="button"
            onClick={handleAdd}
            disabled={!selectedCompetition}
            className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm font-semibold cursor-pointer"
          >
            <Plus size={17} />
            <span>Tambah Peserta</span>
          </button>
        }
      />

      {/* Competition Selector */}
      <div className="admin-card rounded-xl p-4">
        <label htmlFor="climbers-competition-select" className="block text-sm font-semibold text-slate-800 mb-2">
          Pilih Kompetisi
        </label>
        <select
          id="climbers-competition-select"
          value={selectedCompetition ? `${selectedCompetition.type}-${selectedCompetition.id}` : ''}
          onChange={(e) => {
            const val = e.target.value
            const comp = competitions.find((c) => `${c.type}-${c.id}` === val)
            setSelectedCompetition(comp || null)
          }}
          className="w-full min-h-[40px] px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#1D4ED8]"
        >
          <option value="">-- Pilih kompetisi untuk menampilkan dan menambah peserta --</option>
          {competitions.map((comp) => (
            <option key={`${comp.type}-${comp.id}`} value={`${comp.type}-${comp.id}`}>
              {comp.name} ({comp.type === 'boulder' ? 'Boulder' : 'Speed'}) — {comp.round === 'qualification' ? 'Kualifikasi' : comp.round === 'final' ? 'Final' : comp.round}
            </option>
          ))}
        </select>
      </div>

      {!selectedCompetition && (
        <EmptyState
          icon={Users}
          title="Belum ada kompetisi dipilih"
          description="Pilih kompetisi Boulder atau Speed di atas untuk melihat daftar peserta, mengubah nomor BIB, atau menambah peserta baru."
        />
      )}

      {selectedCompetition && (
        <div className="admin-card rounded-xl overflow-hidden">
          {/* Unified Competition Info + Search Toolbar */}
          <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50/70">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <Trophy className="text-slate-600 shrink-0" size={18} />
              <span className="text-sm font-semibold text-slate-900 truncate">
                {selectedCompetition.name}
              </span>
              <StatusBadge tone="accent">
                {selectedCompetition.type === 'boulder' ? 'Boulder' : 'Speed'}
              </StatusBadge>
              <StatusBadge tone="neutral">
                {selectedCompetition.round === 'qualification'
                  ? 'Kualifikasi'
                  : selectedCompetition.round === 'final'
                    ? 'Final'
                    : selectedCompetition.round}
              </StatusBadge>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 lg:w-[420px]">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  type="text"
                  aria-label="Cari peserta"
                  placeholder="Cari nama, BIB, atau tim..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
              <span className="text-xs font-medium text-slate-600 admin-num whitespace-nowrap">
                {filteredClimbers.length}/{climbers.length} peserta
              </span>
            </div>
          </div>

          {/* Data entry actions */}
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center gap-2 bg-white">
            <button
              type="button"
              onClick={() => setShowUploadModal(true)}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
            >
              <FileSpreadsheet size={15} />
              <span>Impor CSV/Excel</span>
            </button>
            <button
              type="button"
              onClick={openCopyModal}
              disabled={copySourceOptions.length === 0}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Copy size={15} />
              <span>Salin dari Kompetisi</span>
            </button>
            {selectedCompetition.type === 'boulder' && (
              <Link
                to={`/dashboard/competitions/${selectedCompetition.id}/climbers-photos`}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors"
              >
                <ImageIcon size={15} />
                <span>Kelola Foto</span>
              </Link>
            )}
          </div>

          {/* Climbers Table */}
          {climbersLoading ? (
            <div className="flex items-center justify-center h-56">
              <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-[#1D4ED8]" />
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="md:hidden divide-y divide-slate-200">
                {filteredClimbers.length === 0 ? (
                  <div className="px-4 py-10 text-center text-sm text-slate-500">
                    {searchQuery ? 'Tidak ada peserta yang sesuai dengan pencarian.' : 'Belum ada data peserta pada kompetisi ini.'}
                  </div>
                ) : (
                  filteredClimbers.map((climber) => (
                    <div key={climber.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold admin-num">
                              #{climber.bib_number || '-'}
                            </span>
                            <span className="text-sm font-semibold text-slate-900 truncate">
                              {climber.name}
                            </span>
                          </div>
                          <div className="text-xs text-slate-600 mt-1 truncate">
                            {climber.team || '-'}
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleEdit(climber)}
                          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer"
                        >
                          <Edit size={14} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(climber.id)}
                          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-medium text-red-700 bg-white hover:bg-red-50 border border-red-200 rounded-lg cursor-pointer"
                        >
                          <Trash2 size={14} />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="hidden md:block overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider w-14">No</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider w-28">BIB</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Nama</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Tim / Sekolah</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600 uppercase tracking-wider w-36">Tindakan</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-200">
                  {filteredClimbers.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-6 py-12 text-center text-sm text-slate-500">
                        {searchQuery ? 'Tidak ada peserta yang sesuai dengan pencarian.' : 'Belum ada data peserta pada kompetisi ini.'}
                      </td>
                    </tr>
                  ) : (
                    filteredClimbers.map((climber, index) => (
                      <tr key={climber.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-600 admin-num">{index + 1}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 text-sm font-semibold text-slate-900 admin-num">
                            <Hash size={14} className="text-slate-400" />
                            {climber.bib_number || '-'}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <User size={15} className="text-slate-400 shrink-0" />
                            <span className="text-sm font-semibold text-slate-900">{climber.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Building2 size={15} className="text-slate-400 shrink-0" />
                            <span className="text-sm text-slate-600">{climber.team || '-'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleEdit(climber)}
                              aria-label={`Edit peserta ${climber.name}`}
                              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
                            >
                              <Edit size={14} />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(climber.id)}
                              aria-label={`Hapus peserta ${climber.name}`}
                              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white hover:bg-red-50 border border-red-200 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 size={14} />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overscroll-contain">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              // Enter key on a new climber = "Simpan & Tambah Lagi" for rapid sequential entry
              handleSubmit({ addAnother: !editingClimber })
            }}
            className="bg-white rounded-xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto overscroll-contain"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div>
                <h3 className="text-xl font-bold text-gray-900">
                  {editingClimber ? 'Edit Peserta' : 'Tambah Peserta'}
                </h3>
                {!editingClimber && addedInSession > 0 && (
                  <p className="text-xs text-slate-500 mt-0.5">{addedInSession} peserta ditambahkan di sesi ini</p>
                )}
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Tutup"
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4">
              {modalNotice && (
                <div className="flex items-start gap-2 p-3 bg-green-50 border border-green-200 text-green-700 rounded-lg text-sm">
                  <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
                  <span>{modalNotice}</span>
                </div>
              )}
              {modalError && (
                <div role="alert" className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
                  <AlertCircle size={18} className="shrink-0 mt-0.5" />
                  <span>{modalError}</span>
                </div>
              )}

              <div>
                <label htmlFor="climber-name-input" className="block text-sm font-semibold text-gray-700 mb-2">
                  Nama Peserta <span className="text-red-500">*</span>
                </label>
                <input
                  id="climber-name-input"
                  ref={nameInputRef}
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Masukkan nama peserta"
                  autoComplete="off"
                />
              </div>

              <div>
                <label htmlFor="climber-bib-input" className="block text-sm font-semibold text-gray-700 mb-2">
                  Nomor Bib <span className="text-red-500">*</span>
                </label>
                <input
                  id="climber-bib-input"
                  type="number"
                  value={formData.bib_number}
                  onChange={(e) => setFormData({ ...formData, bib_number: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Masukkan nomor bib"
                  min="1"
                />
                {!editingClimber && (
                  <p className="text-xs text-gray-500 mt-1">Saran otomatis: BIB tertinggi + 1</p>
                )}
              </div>

              <div>
                <label htmlFor="climber-team-input" className="block text-sm font-semibold text-gray-700 mb-2">
                  Team / Sekolah
                </label>
                <input
                  id="climber-team-input"
                  type="text"
                  value={formData.team}
                  onChange={(e) => setFormData({ ...formData, team: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Masukkan team atau sekolah (opsional)"
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex flex-wrap items-center justify-end gap-3 p-6 border-t border-gray-200">
              <button
                type="button"
                onClick={closeModal}
                className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors font-semibold"
              >
                {addedInSession > 0 ? 'Selesai' : 'Batal'}
              </button>
              {editingClimber ? (
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => handleSubmit({ addAnother: false })}
                    disabled={saving}
                    className="px-4 py-2 border border-blue-600 text-blue-700 bg-white rounded-lg hover:bg-blue-50 transition-colors font-semibold disabled:opacity-50"
                  >
                    Simpan
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    title="Tekan Enter untuk simpan & lanjut"
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold disabled:opacity-50"
                  >
                    {saving ? 'Menyimpan...' : 'Simpan & Tambah Lagi'}
                  </button>
                </>
              )}
            </div>
          </form>
        </div>
      )}

      {/* Import CSV/Excel Modal */}
      {selectedCompetition && (
        <ClimbersUploadModal
          isOpen={showUploadModal}
          onClose={() => setShowUploadModal(false)}
          competitionId={selectedCompetition.id}
          competitionType={selectedCompetition.type}
          onSuccess={fetchClimbers}
        />
      )}

      {/* Copy From Competition Modal */}
      {showCopyModal && selectedCompetition && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overscroll-contain">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto overscroll-contain">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div>
                <h3 className="text-xl font-bold text-gray-900">Salin dari Kompetisi</h3>
                <p className="text-xs text-slate-500 mt-0.5">Tujuan: {selectedCompetition.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCopyModal(false)}
                aria-label="Tutup"
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-600">
                {copyTeamsOnly
                  ? 'Hanya isi Tim / Sekolah yang kosong jika nama dan BIB cocok. Peserta baru tidak ditambahkan.'
                  : 'Peserta (nama, BIB, tim) dari kompetisi sumber akan disalin. Peserta yang sudah ada tidak akan diduplikasi.'}
              </p>
              <div>
                <label htmlFor="copy-source-select" className="block text-sm font-semibold text-gray-700 mb-2">
                  Kompetisi Sumber
                </label>
                <select
                  id="copy-source-select"
                  value={copySourceKey}
                  onChange={(e) => {
                    setCopySourceKey(e.target.value)
                    setCopyError('')
                  }}
                  className="w-full min-h-[40px] px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#1D4ED8]"
                >
                  <option value="">-- Pilih kompetisi sumber --</option>
                  {copySourceOptions.map((comp) => (
                    <option key={`${comp.type}-${comp.id}`} value={`${comp.type}-${comp.id}`}>
                      {comp.name} ({comp.type === 'boulder' ? 'Boulder' : 'Speed'}) — {comp.round === 'qualification' ? 'Kualifikasi' : comp.round === 'final' ? 'Final' : comp.round}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={copyTeamsOnly}
                  disabled={copying}
                  onChange={(e) => setCopyTeamsOnly(e.target.checked)}
                />
                Hanya isi Tim / Sekolah yang kosong
              </label>
              {copyError && (
                <div role="alert" className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
                  <AlertCircle size={18} className="shrink-0 mt-0.5" />
                  <span>{copyError}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200">
              <button
                type="button"
                onClick={() => setShowCopyModal(false)}
                disabled={copying}
                className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors font-semibold disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleCopyFrom}
                disabled={!copySourceKey || copying}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {copying ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white" />
                ) : (
                  <Copy size={16} />
                )}
                {copying ? 'Menyalin...' : copyTeamsOnly ? 'Isi Tim / Sekolah' : 'Salin Peserta'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ClimbersManagementPage
