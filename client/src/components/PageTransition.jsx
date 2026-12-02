import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'

export function ScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [pathname])

  return null
}

export function RouteContentSkeleton({ variant = 'public' }) {
  if (variant === 'dashboard') {
    return (
      <div className="space-y-4 py-2" aria-label="Memuat halaman dashboard">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="h-28 rounded-xl bg-slate-200/80 animate-pulse" />
          <div className="h-28 rounded-xl bg-slate-200/80 animate-pulse" />
          <div className="h-28 rounded-xl bg-slate-200/80 animate-pulse" />
        </div>
        <div className="h-72 rounded-2xl bg-slate-200/70 animate-pulse" />
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6" aria-label="Memuat halaman">
      <div className="h-44 rounded-2xl bg-slate-200/80 animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="h-48 rounded-xl bg-slate-200/75 animate-pulse" />
        <div className="h-48 rounded-xl bg-slate-200/75 animate-pulse" />
        <div className="h-48 rounded-xl bg-slate-200/75 animate-pulse" />
      </div>
    </div>
  )
}

export function PageTransition({ children }) {
  const location = useLocation()
  return (
    <motion.div
      key={location.pathname}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}
