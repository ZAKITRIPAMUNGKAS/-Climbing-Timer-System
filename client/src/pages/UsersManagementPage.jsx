import { useState, useEffect, useCallback } from 'react'
import { UserCog, Plus, Edit, Trash2, Shield, User, RefreshCw } from 'lucide-react'
import PageHeader from '../components/admin/PageHeader'
import StatusBadge from '../components/admin/StatusBadge'
import EmptyState from '../components/admin/EmptyState'

function UsersManagementPage() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    role: 'judge'
  })

  const fetchUsers = useCallback(async () => {
    setLoading(true)
    setFetchError('')
    try {
      const response = await fetch('/api/users', {
        credentials: 'include'
      })
      if (response.ok) {
        const data = await response.json()
        setUsers(Array.isArray(data) ? data : [])
      } else {
        setFetchError('Gagal memuat daftar pengguna. Pastikan akun memiliki izin administrator.')
      }
    } catch (error) {
      console.error('Error fetching users:', error)
      setFetchError('Tidak dapat terhubung ke server saat memuat pengguna.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchUsers()
  }, [fetchUsers])

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      const url = editingUser 
        ? `/api/users/${editingUser.id}`
        : '/api/users'
      
      const method = editingUser ? 'PUT' : 'POST'
      
      const body = editingUser && !formData.password
        ? { username: formData.username, role: formData.role }
        : formData

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body)
      })

      if (response.ok) {
        await fetchUsers()
        setShowModal(false)
        setEditingUser(null)
        setFormData({ username: '', password: '', role: 'judge' })
      } else {
        const error = await response.json()
        alert(error.error || 'Failed to save user')
      }
    } catch (error) {
      console.error('Error saving user:', error)
      alert('Failed to save user')
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this user?')) return

    try {
      const response = await fetch(`/api/users/${id}`, {
        method: 'DELETE',
        credentials: 'include'
      })

      if (response.ok) {
        await fetchUsers()
      } else {
        const error = await response.json()
        alert(error.error || 'Failed to delete user')
      }
    } catch (error) {
      console.error('Error deleting user:', error)
      alert('Failed to delete user')
    }
  }

  const roleLabelMap = {
    admin: 'Admin',
    judge: 'Juri',
    timer: 'Timer'
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Manajemen Pengguna"
          description="Kelola akun operator timer, juri lapangan, dan administrator."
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
        title="Manajemen Pengguna"
        description="Kelola akun operator timer, juri lapangan, dan administrator."
        actions={
          <button
            type="button"
            onClick={() => {
              setEditingUser(null)
              setFormData({ username: '', password: '', role: 'judge' })
              setShowModal(true)
            }}
            className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-lg transition-colors text-sm font-semibold cursor-pointer"
          >
            <Plus size={17} />
            <span>Tambah Pengguna</span>
          </button>
        }
      />

      {fetchError ? (
        <EmptyState
          tone="danger"
          icon={UserCog}
          title="Gagal memuat pengguna"
          description={fetchError}
          action={
            <button
              type="button"
              onClick={fetchUsers}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg border border-red-300 bg-white text-sm font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
            >
              <RefreshCw size={15} />
              <span>Coba lagi</span>
            </button>
          }
        />
      ) : users.length === 0 ? (
        <EmptyState
          icon={UserCog}
          title="Belum ada pengguna"
          description="Tambahkan akun juri, operator timer, atau administrator untuk mengelola sistem."
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <UserCog size={18} className="text-slate-600" />
              <span>Daftar Akun Sistem</span>
            </h2>
            <span className="text-xs font-medium text-slate-500 admin-num">{users.length} akun</span>
          </div>
          <div className="divide-y divide-slate-200">
            {users.map((user) => (
              <div
                key={user.id}
                className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                    {user.role === 'admin' ? <Shield size={17} /> : <User size={17} />}
                  </div>
                  <div className="min-w-0 flex items-center gap-2.5">
                    <span className="text-sm font-semibold text-slate-900 truncate">{user.username}</span>
                    <StatusBadge tone={user.role === 'admin' ? 'accent' : 'neutral'}>
                      {roleLabelMap[user.role] || user.role}
                    </StatusBadge>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingUser(user)
                      setFormData({ username: user.username, password: '', role: user.role })
                      setShowModal(true)
                    }}
                    aria-label={`Edit pengguna ${user.username}`}
                    className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                  >
                    <Edit size={14} />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(user.id)}
                    aria-label={`Hapus pengguna ${user.username}`}
                    className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 bg-white hover:bg-red-50 border border-red-200 text-red-700 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                  >
                    <Trash2 size={14} />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overscroll-contain">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 max-h-[90vh] overflow-y-auto overscroll-contain">
            <h3 className="text-xl font-bold text-gray-900 mb-4">
              {editingUser ? 'Edit User' : 'Add User'}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Username
                </label>
                <input
                  type="text"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {editingUser ? 'New Password (leave blank to keep current)' : 'Password'}
                </label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required={!editingUser}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Role
                </label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="judge">Judge</option>
                  <option value="timer">Timer</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="flex items-center gap-3 pt-4">
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  {editingUser ? 'Update' : 'Create'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false)
                    setEditingUser(null)
                    setFormData({ username: '', password: '', role: 'judge' })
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
    </div>
  )
}

export default UsersManagementPage

