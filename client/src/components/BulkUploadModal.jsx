import { useState, useRef } from 'react'
import { X, Upload, FileSpreadsheet, AlertCircle, CheckCircle2, Download } from 'lucide-react'

const TEMPLATE_COLUMNS = ['name', 'school', 'category', 'achievement']
const TEMPLATE_ROWS = [
  ['Budi Santoso', 'SMA Negeri 1 Karanganyar', 'Putra', 'Juara 1 Kejurda 2025'],
  ['Siti Aminah', 'SMP Negeri 2 Karanganyar', 'Putri', '']
]
const PREVIEW_LIMIT = 5

// Minimal CSV parser: handles quoted fields, escaped quotes, CRLF, and ; or , delimiters.
function parseCsv(text) {
  const clean = text.replace(/^\uFEFF/, '')
  const firstLine = clean.split(/\r?\n/, 1)[0] || ''
  const delimiter = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ','
  const rows = []
  let row = []
  let field = ''
  let inQuotes = false

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === delimiter) {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else {
      field += ch
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }

  const nonEmpty = rows.filter((r) => r.some((cell) => cell.trim() !== ''))
  const headers = (nonEmpty[0] || []).map((h) => h.trim())
  const data = nonEmpty.slice(1).map((r) => r.map((cell) => cell.trim()))
  return { headers, data }
}

function csvEscape(value) {
  const str = String(value ?? '')
  return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str
}

function downloadTemplate() {
  const lines = [TEMPLATE_COLUMNS, ...TEMPLATE_ROWS].map((r) => r.map(csvEscape).join(','))
  const blob = new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'template-atlet.csv'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function BulkUploadModal({ onClose, onSuccess }) {
  const [file, setFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [preview, setPreview] = useState(null)
  const [dragActive, setDragActive] = useState(false)
  const fileInputRef = useRef(null)

  const resetFile = () => {
    setFile(null)
    setPreview(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const buildPreview = (selectedFile) => {
    setPreview(null)
    if (!selectedFile.name.toLowerCase().endsWith('.csv')) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const { headers, data } = parseCsv(String(reader.result || ''))
        const lowerHeaders = headers.map((h) => h.toLowerCase())
        const missing = ['name'].filter((col) => !lowerHeaders.includes(col))
        const unknown = lowerHeaders.filter((h) => h && !TEMPLATE_COLUMNS.includes(h))
        const nameIdx = lowerHeaders.indexOf('name')
        const emptyNameRows = nameIdx === -1
          ? []
          : data.map((r, i) => (!r[nameIdx] ? i + 2 : null)).filter(Boolean)
        setPreview({
          headers,
          rows: data.slice(0, PREVIEW_LIMIT),
          total: data.length,
          missing,
          unknown,
          emptyNameRows
        })
      } catch (err) {
        console.error('CSV preview error:', err)
        setPreview({ parseError: 'File CSV tidak dapat dibaca untuk pratinjau.' })
      }
    }
    reader.onerror = () => setPreview({ parseError: 'File CSV tidak dapat dibaca untuk pratinjau.' })
    reader.readAsText(selectedFile)
  }

  const handleFileSelect = (selectedFile) => {
    const validTypes = [
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/csv'
    ]
    const ext = '.' + selectedFile.name.split('.').pop().toLowerCase()

    if (!validTypes.includes(selectedFile.type) && !['.csv', '.xls', '.xlsx'].includes(ext)) {
      setError('File harus berupa CSV atau Excel (.csv, .xls, .xlsx)')
      return
    }

    if (selectedFile.size > 5 * 1024 * 1024) {
      setError('Ukuran file maksimal 5MB')
      return
    }

    setFile(selectedFile)
    setError('')
    buildPreview(selectedFile)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragActive(false)
    const droppedFile = e.dataTransfer.files[0]
    if (droppedFile) {
      handleFileSelect(droppedFile)
    }
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    setDragActive(true)
  }

  const handleUpload = async () => {
    if (!file) {
      setError('Pilih file terlebih dahulu')
      return
    }

    setUploading(true)
    setError('')

    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch('/api/athletes/bulk-upload', {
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

      if (response.ok) {
        setSuccess(true)
        setTimeout(() => {
          onSuccess()
        }, 1500)
      } else {
        setError(data.error || 'Upload gagal. Periksa format file Anda.')
      }
    } catch (err) {
      console.error('Upload error:', err)
      setError('Terjadi kesalahan saat upload. Silakan coba lagi.')
    } finally {
      setUploading(false)
    }
  }

  const hasBlockingIssue = Boolean(preview && !preview.parseError && preview.missing?.length > 0)

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overscroll-contain">
      <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto overscroll-contain">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-50 rounded-lg">
              <Upload className="text-blue-600" size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-gray-900">Bulk Upload Atlet</h3>
              <p className="text-sm text-gray-500">Upload file CSV atau Excel untuk menambahkan banyak atlet sekaligus</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Instructions */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
              <h4 className="font-semibold text-blue-900">Format File:</h4>
              <button
                type="button"
                onClick={downloadTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-white border border-blue-300 rounded-lg hover:bg-blue-100 transition-colors"
              >
                <Download size={14} />
                Download Template CSV
              </button>
            </div>
            <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
              <li>
                Kolom: <code className="font-mono">name, school, category, achievement</code>
              </li>
              <li><code className="font-mono">name</code> wajib diisi; kolom lain opsional</li>
              <li>Baris pertama adalah header</li>
              <li>Format yang didukung: CSV, XLS, XLSX (maks. 5MB)</li>
            </ul>
          </div>

          {/* Drop Zone */}
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={() => setDragActive(false)}
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
              dragActive
                ? 'border-blue-500 bg-blue-50'
                : file
                  ? 'border-green-300 bg-green-50'
                  : 'border-gray-300 hover:border-blue-400 hover:bg-gray-50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xls,.xlsx"
              onChange={(e) => {
                if (e.target.files[0]) {
                  handleFileSelect(e.target.files[0])
                }
              }}
              className="hidden"
            />

            {file ? (
              <div className="space-y-3">
                <CheckCircle2 className="mx-auto text-green-600" size={48} />
                <div>
                  <div className="font-semibold text-gray-900">{file.name}</div>
                  <div className="text-sm text-gray-500">
                    {(file.size / 1024).toFixed(2)} KB
                  </div>
                </div>
                <button
                  type="button"
                  onClick={resetFile}
                  className="text-sm text-red-600 hover:text-red-700 font-medium"
                >
                  Hapus file
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <FileSpreadsheet className="mx-auto text-gray-400" size={48} />
                <div>
                  <div className="font-semibold text-gray-900 mb-1">
                    Drag & drop file di sini
                  </div>
                  <div className="text-sm text-gray-500 mb-3">atau</div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold"
                  >
                    Pilih File
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* CSV Preview */}
          {preview?.parseError && (
            <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg text-sm">
              <AlertCircle size={18} />
              <span>{preview.parseError}</span>
            </div>
          )}
          {preview && !preview.parseError && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-gray-800">
                  Pratinjau ({Math.min(PREVIEW_LIMIT, preview.total)} dari {preview.total} baris)
                </h4>
              </div>
              {preview.missing.length > 0 && (
                <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
                  <AlertCircle size={18} className="shrink-0 mt-0.5" />
                  <span>Kolom wajib tidak ditemukan: <strong>{preview.missing.join(', ')}</strong>. Gunakan template agar header sesuai.</span>
                </div>
              )}
              {preview.unknown.length > 0 && (
                <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg text-sm">
                  <AlertCircle size={18} className="shrink-0 mt-0.5" />
                  <span>Kolom tidak dikenal akan diabaikan: {preview.unknown.join(', ')}</span>
                </div>
              )}
              {preview.emptyNameRows.length > 0 && (
                <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg text-sm">
                  <AlertCircle size={18} className="shrink-0 mt-0.5" />
                  <span>
                    {preview.emptyNameRows.length} baris dengan nama kosong (baris {preview.emptyNameRows.slice(0, 10).join(', ')}
                    {preview.emptyNameRows.length > 10 ? ', …' : ''}).
                  </span>
                </div>
              )}
              <div className="overflow-x-auto border border-gray-200 rounded-lg">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      {preview.headers.map((h, i) => (
                        <th key={i} className="text-left px-3 py-2 font-semibold text-gray-700 whitespace-nowrap">{h || <em className="text-gray-400">(kosong)</em>}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {preview.rows.length === 0 ? (
                      <tr>
                        <td colSpan={Math.max(1, preview.headers.length)} className="px-3 py-4 text-center text-gray-500">
                          Tidak ada baris data.
                        </td>
                      </tr>
                    ) : (
                      preview.rows.map((r, ri) => (
                        <tr key={ri}>
                          {preview.headers.map((_, ci) => (
                            <td key={ci} className="px-3 py-2 text-gray-700 whitespace-nowrap">
                              {r[ci] || <span className="text-gray-300">—</span>}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div role="alert" className="flex items-center gap-2 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">
              <AlertCircle size={20} />
              <span className="text-sm">{error}</span>
            </div>
          )}

          {/* Success Message */}
          {success && (
            <div className="flex items-center gap-2 p-4 bg-green-50 border border-green-200 text-green-700 rounded-lg">
              <CheckCircle2 size={20} />
              <span className="text-sm">Upload berhasil! Memproses data...</span>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-semibold disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleUpload}
              disabled={!file || uploading || success || hasBlockingIssue}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {uploading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white"></div>
                  <span>Uploading...</span>
                </>
              ) : (
                <>
                  <Upload size={18} />
                  <span>Upload</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default BulkUploadModal
