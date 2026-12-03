/**
 * EmptyState — Consistent empty or error state panel for admin views.
 */
function EmptyState({ icon: Icon, title, description, action, tone = 'neutral' }) {
  const isError = tone === 'danger'
  return (
    <div
      className={`rounded-xl border px-6 py-12 text-center ${
        isError
          ? 'border-red-200 bg-red-50/40'
          : 'border-slate-200 bg-white'
      }`}
    >
      {Icon && (
        <div
          className={`mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full ${
            isError ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-500'
          }`}
        >
          <Icon className="h-5 w-5" />
        </div>
      )}
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      {description && (
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">{description}</p>
      )}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  )
}

export default EmptyState
