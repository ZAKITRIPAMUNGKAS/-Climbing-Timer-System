const TONE_CLASSES = {
  success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-red-50 text-red-800 border-red-200',
  accent: 'bg-blue-50 text-blue-800 border-blue-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200'
}

/**
 * StatusBadge — Semantic pill badge with explicit text label.
 */
function StatusBadge({ tone = 'neutral', children, className = '' }) {
  const toneClass = TONE_CLASSES[tone] || TONE_CLASSES.neutral
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-4 whitespace-nowrap ${toneClass} ${className}`}
    >
      {children}
    </span>
  )
}

export default StatusBadge
