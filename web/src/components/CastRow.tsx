import type { BaseItemPerson } from '@jellyfin/sdk/lib/generated-client/models/base-item-person'
import { getPersonImageUrl } from '../lib/images'

type CastRowProps = {
  people?: BaseItemPerson[] | null
}

export function CastRow({ people }: CastRowProps) {
  const cast = (people ?? []).filter((person) => person.Name).slice(0, 16)
  if (cast.length === 0) return null

  return (
    <section>
      <h2 className="mb-3 font-[family-name:var(--font-display)] text-2xl text-[var(--text-strong)]">
        Cast
      </h2>
      <div className="flex gap-4 overflow-x-auto pb-2 [scrollbar-width:thin]">
        {cast.map((person) => {
          const image = getPersonImageUrl(person)
          return (
            <div key={`${person.Id ?? person.Name}-${person.Role}`} className="w-28 shrink-0">
              <div className="aspect-square overflow-hidden rounded-full bg-[var(--surface)] ring-1 ring-[var(--border)]">
                {image ? (
                  <img src={image} alt="" className="h-full w-full object-cover" loading="lazy" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-2xl text-[var(--muted)]">
                    {(person.Name ?? '?').slice(0, 1)}
                  </div>
                )}
              </div>
              <p className="mt-2 line-clamp-2 text-sm font-medium text-[var(--text-strong)]">
                {person.Name}
              </p>
              {person.Role ? (
                <p className="line-clamp-2 text-xs text-[var(--muted)]">{person.Role}</p>
              ) : null}
            </div>
          )
        })}
      </div>
    </section>
  )
}
