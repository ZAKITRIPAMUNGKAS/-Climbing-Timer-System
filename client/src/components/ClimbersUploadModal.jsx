import { useState, useRef } from 'react'
import { Upload, X, FileText, CheckCircle, AlertCircle, AlertTriangle, Download } from 'lucide-react'

const TEMPLATE_COLUMNS = ['name', 'bib_number', 'team']
const TEMPLATE_ROWS = [
  ['John Doe', '1', 'Tim A'],
  ['Jane Smith', '2', 'Tim B']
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

function downloadTemplate() {
  const lines = [TEMPLATE_COLUMNS, ...TEMPLATE_ROWS].map((r) => r.join(','))
  const blob = new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'template-peserta.csv'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function analyzeCsv(headers, data) {
  const lower = headers.map((h) => h.toLowerCase())
  const nameIdx = lower.indexOf('name')
  const bibIdx = lower.indexOf('bib_number')
  const missingColumns = []
  if (nameIdx === -1) missingColumns.push('name')
  if (bibIdx === -1) missingColumns.push('bib_number')

  const emptyCells = []
  const invalidBibs = []
  const bibRows = new Map()

  data.forEach((r, i) => {
    const line = i + 2 // +1 header, +1 human index
    if (nameIdx !== -1 && !r[nameIdx]) emptyCells.push({ line, column: 'name' })
    if (bibIdx !== -1) {
      const bib = r[bibIdx]
      if (!bib) {
        emptyCells.push({ line, column: 'bib_number' })
      } else if (!/^\d+$/.test(bib)) {
        invalidBibs.push({ line, value: bib })
      } else {
        const key = String(parseInt(bib, 10))
        if (!bibRows.has(key)) bibRows.set(key, [])
        bibRows.get(key).push(line)
      }
    }
  })

  const duplicateBibs = [...bibRows.entries()]
    .filter(([, lines]) => lines.length > 1)
    .map(([bib, lines]) => ({ bib, lines }))

  return { nameIdx, bibIdx, missingColumns, emptyCells, invalidBibs, duplicateBibs }
}

function ClimbersUploadModal({ isOpen, onClose, competitionId, competitionType, onSuccess }) {
  const [file, setFile] = useState(null)
  const [dragActive, setDragActive] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(null)
  const fileInputRef = useRef(null)

  if (!isOpen) return null

  const resetFile = () => {
    setFile(null)
    setPreview(null)
    setError('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const buildPreview = (selectedFile) => {
    setPreview(null)
    if (!selectedFile.name.toLowerCase().endsWith('.csv')) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const { headers, data } = parseCsv(String(reader.result || ''))
        setPreview({
          headers,
          rows: data.slice(0, PREVIEW_LIMIT),
          total: data.length,
          analysis: analyzeCsv(headers, data)
        })
      } catch (err) {
        console.error('CSV preview error:', err)
        setPreview({ parseError: 'File CSV tidak dapat dibaca untuk pratinjau.' })
      }
    }
    reader.onerror = () => setPreview({ parseError: 'File CSV tidak dapat dibaca untuk pratinjau.' })
    reader.readAsText(selectedFile)
  }

  const validateFile = (candidate) => {
    const validTypes = ['text/csv', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
    const validExtensions = ['.csv', '.xls', '.xlsx']
    const fileExtension = '.' + candidate.name.split('.').pop().toLowerCase()

    if (!validTypes.includes(candidate.type) && !validExtensions.includes(fileExtension)) {
      setError('Tipe file tidak valid. Gunakan file CSV, XLS, atau XLSX.')
      return false
    }

    if (candidate.size > 10 * 1024 * 1024) {
      setError('Ukuran file terlalu besar. Maksimal 10MB.')
      return false
    }

    setError('')
    return true
  }

  const acceptFile = (candidate) => {
    if (validateFile(candidate)) {
      setFile(candidate)
      buildPreview(candidate)
    }
  }

  const handleDrag = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      acceptFile(e.dataTransfer.files[0])
    }
  }

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      acceptFile(e.target.files[0])
    }
  }

  const handleUpload = async () => {
    if (!file) {
      setError('Pilih file terlebih dahulu.')
      return
    }

    setUploading(true)
    setResult(null)
    setError('')

    try {
      const formData = new FormData()
      formData.append('file', file)

      const url = competitionType === 'boulder'
        ? `/api/competitions/${competitionId}/climbers/bulk-upload`
        : `/api/speed-competitions/${competitionId}/climbers/bulk-upload`

      const response = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        body: formData
      })

      const contentType = response.headers.get('content-type')
      if (!contentType || !contentType.includes('application/json')) {
        const text = await response.text()
        throw new Error(`Server returned ${response.status}: ${text.substring(0, 100)}`)
      }

      const data = await response.json()

      if (response.ok) {
        setResult({
          success: true,
          message: data.message,
          inserted: data.inserted,
          skipped: data.skipped,
          errors: data.errors,
          details: data.details
        })
        if (onSuccess) {
          onSuccess()
        }
      } else {
        setResult({
          success: false,
          message: data.error || 'Upload gagal'
        })
      }
    } catch (err) {
      console.error('Upload error:', err)
      setResult({
        success: false,
        message: 'Gagal mengupload file: ' + err.message
      })
    } finally {
      setUploading(false)
    }
  }

  const handleClose = () => {
    setFile(null)
    setResult(null)
    setPreview(null)
    setError('')
    onClose()
  }

  const analysis = preview && !preview.parseError ? preview.analysis : null
  const hasBlockingIssue = Boolean(analysis && analysis.missingColumns.length > 0)
  const hasWarnings = Boolean(
    analysis && (analysis.emptyCells.length > 0 || analysis.duplicateBibs.length > 0 || analysis.invalidBibs.length > 0)
  )

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overscroll-contain">
      <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto overscroll-contain">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-bold text-gray-900">Impor Data Peserta</h3>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup"
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        {!result ? (
          <>
            <div className="mb-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <p className="text-sm text-gray-600">
                  Upload file CSV atau Excel dengan format:
                </p>
                <button
                  type="button"
                  onClick={downloadTemplate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors"
                >
                  <Download size={14} />
                  Download Template CSV
                </button>
              </div>
              <div className="bg-gray-50 rounded-lg p-4 mb-4">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      {TEMPLATE_COLUMNS.map((col) => (
                        <th key={col} className="text-left p-2 font-semibold font-mono">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {TEMPLATE_ROWS.map((r, i) => (
                      <tr key={i}>
                        {r.map((cell, ci) => (
                          <td key={ci} className="p-2">{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-gray-500">
                * Kolom name dan bib_number wajib diisi. Team bersifat opsional.
              </p>
            </div>

            <div
              className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                dragActive
                  ? 'border-blue-500 bg-blue-50'
                  : file
                    ? 'border-green-500 bg-green-50'
                    : 'border-gray-300 bg-gray-50'
              }`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
            >
              <input
                ref={fileInputRef}
                type="file"
                id="climbers-file-upload"
                className="hidden"
                accept=".csv,.xls,.xlsx"
                onChange={handleFileChange}
              />
              {file ? (
                <div className="flex items-center justify-center gap-3">
                  <FileText className="text-green-600" size={32} />
                  <div className="text-left">
                    <p className="font-semibold text-gray-900">{file.name}</p>
                    <p className="text-sm text-gray-600">
                      {(file.size / 1024).toFixed(2)} KB
                      {preview && !preview.parseError && ` • ${preview.total} baris data`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={resetFile}
                    aria-label="Hapus file"
                    className="ml-auto text-red-600 hover:text-red-700"
                  >
                    <X size={20} />
                  </button>
                </div>
              ) : (
                <div>
                  <Upload className="mx-auto mb-4 text-gray-400" size={48} />
                  <p className="text-gray-600 mb-2">
                    Drag & drop file di sini atau klik untuk memilih
                  </p>
                  <p className="text-sm text-gray-500">
                    CSV, XLS, atau XLSX (max 10MB)
                  </p>
                  <label
                    htmlFor="climbers-file-upload"
                    className="inline-block mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer transition-colors"
                  >
                    Pilih File
                  </label>
                </div>
              )}
            </div>

            {/* Inline error banner */}
            {error && (
              <div role="alert" className="mt-4 flex items-start gap-2 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
                <AlertCircle size={18} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* CSV Preview & validation */}
            {preview?.parseError && (
              <div className="mt-4 flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg text-sm">
                <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                <span>{preview.parseError}</span>
              </div>
            )}

            {analysis && (
              <div className="mt-4 space-y-3">
                {analysis.missingColumns.length > 0 && (
                  <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
                    <AlertCircle size={18} className="shrink-0 mt-0.5" />
                    <span>
                      Kolom wajib tidak ditemukan: <strong>{analysis.missingColumns.join(', ')}</strong>. Gunakan template agar header sesuai.
                    </span>
                  </div>
                )}
                {hasWarnings && (
                  <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg text-sm space-y-1">
                    <div className="flex items-center gap-2 font-semibold">
                      <AlertTriangle size={16} />
                      Periksa data sebelum upload
                    </div>
                    <ul className="list-disc list-inside space-y-0.5">
                      {analysis.emptyCells.length > 0 && (
                        <li>
                          {analysis.emptyCells.length} sel wajib kosong:{' '}
                          {analysis.emptyCells.slice(0, 6).map((c) => `baris ${c.line} (${c.column})`).join(', ')}
                          {analysis.emptyCells.length > 6 ? ', …' : ''}
                        </li>
                      )}
                      {analysis.invalidBibs.length > 0 && (
                        <li>
                          BIB bukan angka:{' '}
                          {analysis.invalidBibs.slice(0, 6).map((c) => `baris ${c.line} ("${c.value}")`).join(', ')}
                          {analysis.invalidBibs.length > 6 ? ', …' : ''}
                        </li>
                      )}
                      {analysis.duplicateBibs.length > 0 && (
                        <li>
                          BIB duplikat:{' '}
                          {analysis.duplicateBibs.slice(0, 6).map((d) => `#${d.bib} (baris ${d.lines.join(', ')})`).join('; ')}
                          {analysis.duplicateBibs.length > 6 ? '; …' : ''}
                        </li>
                      )}
                    </ul>
                  </div>
                )}

                <div>
                  <h4 className="text-sm font-semibold text-gray-800 mb-2">
                    Pratinjau ({Math.min(PREVIEW_LIMIT, preview.total)} dari {preview.total} baris)
                  </h4>
                  <div className="overflow-x-auto border border-gray-200 rounded-lg">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="text-left px-3 py-2 font-semibold text-gray-500 w-12">#</th>
                          {preview.headers.map((h, i) => (
                            <th key={i} className="text-left px-3 py-2 font-semibold text-gray-700 whitespace-nowrap">
                              {h || <em className="text-gray-400">(kosong)</em>}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {preview.rows.length === 0 ? (
                          <tr>
                            <td colSpan={preview.headers.length + 1} className="px-3 py-4 text-center text-gray-500">
                              Tidak ada baris data.
                            </td>
                          </tr>
                        ) : (
                          preview.rows.map((r, ri) => {
                            const line = ri + 2
                            const bib = analysis.bibIdx !== -1 ? r[analysis.bibIdx] : null
                            const isDup = bib && analysis.duplicateBibs.some((d) => d.lines.includes(line))
                            return (
                              <tr key={ri}>
                                <td className="px-3 py-2 text-gray-400">{line}</td>
                                {preview.headers.map((_, ci) => {
                                  const required = ci === analysis.nameIdx || ci === analysis.bibIdx
                                  const empty = !r[ci]
                                  const dupCell = isDup && ci === analysis.bibIdx
                                  return (
                                    <td
                                      key={ci}
                                      className={`px-3 py-2 whitespace-nowrap ${
                                        required && empty
                                          ? 'bg-red-50 text-red-600'
                                          : dupCell
                                            ? 'bg-amber-50 text-amber-800 font-semibold'
                                            : 'text-gray-700'
                                      }`}
                                    >
                                      {r[ci] || <span className={required ? 'text-red-400 italic' : 'text-gray-300'}>{required ? 'kosong' : '—'}</span>}
                                    </td>
                                  )
                                })}
                              </tr>
                            )
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center gap-3 mt-6">
              <button
                type="button"
                onClick={handleUpload}
                disabled={!file || uploading || hasBlockingIssue}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {uploading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white"></div>
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload size={18} />
                    {hasWarnings ? 'Upload Tetap' : 'Upload'}
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
              >
                Batal
              </button>
            </div>
          </>
        ) : (
          <div>
            {result.success ? (
              <div className="text-center py-6">
                <CheckCircle className="mx-auto mb-4 text-green-600" size={48} />
                <h4 className="text-lg font-semibold text-gray-900 mb-2">Upload Berhasil!</h4>
                <p className="text-gray-600 mb-4">{result.message}</p>
                <div className="bg-gray-50 rounded-lg p-4 mb-4">
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                      <div className="text-2xl font-bold text-green-600">{result.inserted ?? 0}</div>
                      <div className="text-sm text-gray-600">Ditambahkan</div>
                    </div>
                    <div>
                      <div className="text-2xl font-bold text-yellow-600">{result.skipped ?? 0}</div>
                      <div className="text-sm text-gray-600">Dilewati</div>
                    </div>
                    <div>
                      <div className="text-2xl font-bold text-red-600">{result.errors ?? 0}</div>
                      <div className="text-sm text-gray-600">Error</div>
                    </div>
                  </div>
                </div>
                {result.details && result.details.errors && result.details.errors.length > 0 && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4 text-left">
                    <p className="font-semibold text-red-800 mb-2">Errors:</p>
                    <ul className="text-sm text-red-700 space-y-1">
                      {result.details.errors.map((errItem, idx) => (
                        <li key={idx}>{typeof errItem === 'string' ? errItem : JSON.stringify(errItem)}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Tutup
                </button>
              </div>
            ) : (
              <div className="text-center py-6">
                <AlertCircle className="mx-auto mb-4 text-red-600" size={48} />
                <h4 className="text-lg font-semibold text-gray-900 mb-2">Upload Gagal</h4>
                <p className="text-gray-600 mb-4">{result.message}</p>
                <button
                  type="button"
                  onClick={() => setResult(null)}
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Coba Lagi
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default ClimbersUploadModal
