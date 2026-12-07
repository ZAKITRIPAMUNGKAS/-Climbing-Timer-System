import { useState, useEffect } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import {
  AlertCircle,
  Eye,
  EyeOff,
  ArrowLeft,
  ArrowRight
} from 'lucide-react'
import { saveSession, isAuthenticated } from '../utils/session'

function LoginPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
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
    <div className="min-h-screen bg-[#0B0B0D] flex flex-col lg:grid lg:grid-cols-12">
      {/* Left Editorial Photography Panel (Desktop) */}
      <div className="hidden lg:flex lg:col-span-7 relative overflow-hidden flex-col justify-between p-12 xl:p-16 text-white">
        <img
          src="/hero-landing.jpg"
          alt="Atlet Panjat Tebing FPTI Karanganyar"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0D] via-[#0B0B0D]/35 to-[#0B0B0D]/70" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B0B0D]/75 via-transparent to-[#0B0B0D]/20" />

        {/* Top Bar */}
        <div className="relative z-10 flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-3.5 group">
            <div className="h-11 w-11 rounded-lg bg-white p-1 shadow-md flex items-center justify-center overflow-hidden">
              <img
                src="/logo.jpeg"
                alt="FPTI Karanganyar"
                className="w-full h-full object-contain"
                onError={(e) => {
                  e.target.style.display = 'none'
                }}
              />
            </div>
            <div className="leading-tight">
              <span className="block text-[11px] font-bold uppercase tracking-[0.22em] text-amber-400">
                FPTI Karanganyar
              </span>
              <span className="block text-sm font-heading font-bold text-white">
                Competition Control
              </span>
            </div>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-200 hover:text-white border-b border-white/30 hover:border-white pb-1 transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Beranda</span>
          </Link>
        </div>

        {/* Bottom Editorial Statement */}
        <div className="relative z-10 max-w-xl">
          <div className="border-l-4 border-[#DC2626] pl-5 space-y-3">
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-zinc-300">
              Speed &amp; Boulder Arena
            </p>
            <h1 className="text-4xl xl:text-5xl font-heading font-black uppercase tracking-tight leading-[1.05] text-white">
              Presisi di Setiap Lintasan.
            </h1>
            <p className="text-sm text-zinc-300 leading-relaxed max-w-md">
              Sistem resmi pencatatan waktu, penilaian juri, dan kendali siaran langsung kejuaraan panjat tebing Kabupaten Karanganyar.
            </p>
          </div>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="flex-1 lg:col-span-5 bg-[#F7F6F2] text-zinc-900 flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-14 xl:px-16 border-l border-zinc-200">
        {/* Mobile Header */}
        <div className="lg:hidden flex items-center justify-between pb-6 border-b border-zinc-200">
          <Link to="/" className="inline-flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-white border border-zinc-200 p-1 flex items-center justify-center overflow-hidden">
              <img
                src="/logo.jpeg"
                alt="FPTI Karanganyar"
                className="w-full h-full object-contain"
                onError={(e) => {
                  e.target.style.display = 'none'
                }}
              />
            </div>
            <div className="leading-tight">
              <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-[#DC2626]">
                FPTI Karanganyar
              </span>
              <span className="block text-sm font-heading font-bold text-zinc-900">
                Competition Control
              </span>
            </div>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900"
          >
            <ArrowLeft size={14} />
            <span>Beranda</span>
          </Link>
        </div>

        {/* Center Form */}
        <div className="w-full max-w-sm mx-auto my-auto py-10">
          <div className="space-y-2 mb-8">
            <div className="flex items-center gap-2">
              <span className="inline-block w-6 h-0.5 bg-[#DC2626]" />
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-500">
                Otorisasi Petugas
              </span>
            </div>
            <h2 className="text-3xl font-heading font-extrabold tracking-tight text-zinc-950">
              Masuk ke Sistem
            </h2>
            <p className="text-sm text-zinc-600">
              Gunakan akun admin, juri, atau operator timer yang terdaftar.
            </p>
          </div>

          <form className="space-y-5" onSubmit={handleSubmit}>
            {error && (
              <div className="bg-red-50 border-l-4 border-[#DC2626] text-red-800 px-4 py-3 rounded-r-md flex items-start gap-2.5">
                <AlertCircle size={18} className="shrink-0 mt-0.5 text-[#DC2626]" />
                <span className="text-sm font-medium leading-snug">{error}</span>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="username"
                  className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-2"
                >
                  Username
                </label>
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="block w-full px-3.5 py-3 bg-white border border-zinc-300 rounded-lg text-sm text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 transition-colors"
                  placeholder="Masukkan username"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-2"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="block w-full px-3.5 pr-11 py-3 bg-white border border-zinc-300 rounded-lg text-sm text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 transition-colors"
                    placeholder="Masukkan password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-400 hover:text-zinc-700 transition-colors"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-3.5 px-5 rounded-lg text-sm font-bold tracking-wide text-white bg-[#DC2626] hover:bg-[#B91C1C] active:bg-[#991B1B] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#DC2626] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/30 border-t-white"></div>
                  <span>Memproses...</span>
                </>
              ) : (
                <>
                  <span>Masuk</span>
                  <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Bottom Footnote */}
        <div className="pt-6 border-t border-zinc-200 flex items-center justify-between text-xs text-zinc-500">
          <span>FPTI Kab. Karanganyar</span>
          <span>Hubungi admin lomba jika terkendala akses.</span>
        </div>
      </div>
    </div>
  )
}

export default LoginPage

