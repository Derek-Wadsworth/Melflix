type PosterSkeletonProps = {
  count?: number
  size?: 'row' | 'grid'
}

export function PosterSkeleton({ count = 6, size = 'row' }: PosterSkeletonProps) {
  const widthClass = size === 'grid' ? 'w-full' : 'w-[9.5rem] sm:w-[10.5rem]'

  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={`${widthClass} shrink-0 animate-pulse`}>
          <div className="aspect-[2/3] rounded-md bg-[var(--surface)] ring-1 ring-[var(--border)]" />
          <div className="mt-2 h-3 w-3/4 rounded bg-[var(--surface)]" />
          <div className="mt-1.5 h-2.5 w-1/3 rounded bg-[var(--surface)]" />
        </div>
      ))}
    </>
  )
}
