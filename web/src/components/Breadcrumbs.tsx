import { Link } from 'react-router-dom'

export type Crumb = {
  label: string
  to?: string
}

type BreadcrumbsProps = {
  items: Crumb[]
}

export function Breadcrumbs({ items }: BreadcrumbsProps) {
  if (items.length === 0) return null

  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      {items.map((item, index) => {
        const isLast = index === items.length - 1
        return (
          <span key={`${item.label}-${index}`} className="flex items-center gap-2">
            {index > 0 ? (
              <span className="text-[var(--border)]" aria-hidden>
                /
              </span>
            ) : null}
            {item.to && !isLast ? (
              <Link
                to={item.to}
                className="text-[var(--muted)] no-underline transition hover:text-[var(--brand)]"
              >
                {item.label}
              </Link>
            ) : (
              <span
                className={isLast ? 'text-[var(--text)]' : 'text-[var(--muted)]'}
                aria-current={isLast ? 'page' : undefined}
              >
                {item.label}
              </span>
            )}
          </span>
        )
      })}
    </nav>
  )
}
