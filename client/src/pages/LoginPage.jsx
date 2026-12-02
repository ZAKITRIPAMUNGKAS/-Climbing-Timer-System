import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { LogIn, AlertCircle } from 'lucide-react'
import { saveSession, isAuthenticated } from '../utils/session'

function LoginPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  const from = location.state?.from?.pathname || '/dashboard'

  // Check if user is already logged in (has valid session)
  useEffect(() => {
    const checkExistingSession = async () => {
      if (isAuthenticated()) {
        // Verify with server
        try {
          const response = await fetch('/api/check-auth', {
            credentials: 'include'
          })
          
          if (response.status === 429) {
            // Rate limited - just continue, don't block login
            console.warn('Rate limited on auth check')
            return
          }
          
          if (!response.ok) {
            // Not authenticated or other error
            return
          }
          
          const data = await response.json()
          if (data.authenticated) {
            navigate(from, { replace: true })
          }
        } catch (error) {
          console.error('Session check error:', error)
          // Don't block login on error
        }
      }
    }
    checkExistingSession()
  }, [navigate, from])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ username, password }),
      })

      if (response.status === 429) {
        setError('Terlalu banyak percobaan login. Silakan tunggu sebentar dan coba lagi.')
        setLoading(false)
        return
      }

      const data = await response.json()

      if (response.ok) {
        // Save session to localStorage
        if (data.user) {
          saveSession(data.user)
        }
        navigate(from, { replace: true })
      } else {
        setError(data.error || 'Login gagal. Periksa username dan password Anda.')
      }
    } catch (error) {
      console.error('Login error:', error)
      setError('Terjadi kesalahan. Silakan coba lagi.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="mx-auto h-16 w-16 rounded-full bg-white p-1.5 border-2 border-blue-500 flex items-center justify-center overflow-hidden">
            <img
              src="/logo.jpeg"
              alt="FPTI Karanganyar"
              className="w-full h-full object-contain"
              onError={(e) => {
                e.target.style.display = 'none'
              }}
            />
          </div>
          <h2 className="mt-6 text-3xl font-bold text-gray-900">
            Masuk ke Akun
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            Akses dashboard, judge interface, atau timer system
          </p>
        </div>

        <form className="mt-8 space-y-6 bg-white p-8 rounded-xl shadow-sm border border-gray-200" onSubmit={handleSubmit}>
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center gap-2">
              <AlertCircle size={20} />
              <span className="text-sm">{error}</span>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-2">
                Username
              </label>
              <input
                id="username"
                name="username"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="appearance-none relative block w-full px-4 py-3 border border-gray-300 placeholder-gray-400 text-gray-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                placeholder="Masukkan username"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="appearance-none relative block w-full px-4 py-3 border border-gray-300 placeholder-gray-400 text-gray-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                placeholder="Masukkan password"
              />
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={loading}
              className="group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-semibold rounded-lg text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-white"></div>
                  <span>Memproses...</span>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <LogIn size={18} />
                  <span>Masuk</span>
                </div>
              )}
            </button>
          </div>

          <div className="text-center">
            <a
              href="/"
              className="text-sm text-blue-600 hover:text-blue-700 font-medium"
            >
              ← Kembali ke Beranda
            </a>
          </div>
        </form>
      </div>
    </div>
  )
}

export default LoginPage

