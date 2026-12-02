function LeaderboardSkeleton({
  title = 'Memuat Klasemen Live',
  subtitle = 'Menyinkronkan data pertandingan & skor atlet...',
  rows = 8,
  bigScreen = false
}) {
  return (
    <div
      className={`min-h-screen bg-[#050505] text-zinc-200 ${bigScreen ? 'pt-0' : 'pt-20 sm:pt-24 md:pt-20'} pb-12 overflow-x-hidden`}
      aria-busy="true"
      aria-live="polite"
    >
      {/* Header Skeleton */}
      <div className="bg-[#121212] border-b border-zinc-800 py-8">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
            <div className="space-y-3 flex-1 min-w-0 w-full">
              <div className="inline-flex items-center gap-2.5 px-3 py-1 rounded-full bg-[#FFB800]/10 border border-[#FFB800]/25">
                <span className="size-3.5 rounded-full border-2 border-[#FFB800]/30 border-t-[#FFB800] animate-spin" />
                <span className="text-[11px] font-bold tracking-[0.16em] text-[#FFB800] uppercase">
                  {title}
                </span>
              </div>
              <div className="skeleton-shimmer-dark h-10 sm:h-12 w-72 sm:w-96 max-w-full" />
              <div className="flex items-center gap-3">
                <div className="skeleton-shimmer-dark h-4 w-48" />
                <span className="text-xs text-zinc-500 font-mono hidden sm:inline">{subtitle}</span>
              </div>
            </div>

            {!bigScreen && (
              <div className="flex items-center gap-3">
                <div className="skeleton-shimmer-dark h-9 w-28" />
                <div className="skeleton-shimmer-dark h-9 w-24" />
                <div className="skeleton-shimmer-dark h-9 w-24" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Content Skeleton */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 mt-8 space-y-6">
        {!bigScreen && (
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="skeleton-shimmer-dark h-10 w-full md:w-96" />
            <div className="skeleton-shimmer-dark h-5 w-40" />
          </div>
        )}

        {/* Table Header Skeleton */}
        <div className="hidden md:grid grid-cols-12 gap-4 px-6 py-3 bg-[#121212] border border-zinc-800/80 rounded-t-sm">
          <div className="col-span-1 skeleton-shimmer-dark h-4 w-8" />
          <div className="col-span-4 skeleton-shimmer-dark h-4 w-28" />
          <div className="col-span-5 skeleton-shimmer-dark h-4 w-44 mx-auto" />
          <div className="col-span-2 skeleton-shimmer-dark h-4 w-16 ml-auto" />
        </div>

        {/* Rows Skeleton */}
        <div className="space-y-2.5">
          {Array.from({ length: rows }, (_, idx) => (
            <div
              key={`lb-skel-${idx}`}
              className="grid grid-cols-12 items-center gap-4 px-5 py-4 bg-[#0D0D0F] border border-zinc-800/70 rounded-sm"
            >
              <div className="col-span-2 md:col-span-1">
                <div className="skeleton-shimmer-dark h-8 w-8 rounded" />
              </div>
              <div className="col-span-7 md:col-span-4 space-y-2">
                <div className="skeleton-shimmer-dark h-4 w-3/4" />
                <div className="skeleton-shimmer-dark h-3 w-1/2" />
              </div>
              <div className="hidden md:flex col-span-5 items-center justify-center gap-2">
                <div className="skeleton-shimmer-dark h-7 w-10 rounded" />
                <div className="skeleton-shimmer-dark h-7 w-10 rounded" />
                <div className="skeleton-shimmer-dark h-7 w-10 rounded" />
                <div className="skeleton-shimmer-dark h-7 w-10 rounded" />
              </div>
              <div className="col-span-3 md:col-span-2 flex justify-end">
                <div className="skeleton-shimmer-dark h-7 w-16 rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default LeaderboardSkeleton
