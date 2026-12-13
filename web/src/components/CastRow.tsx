import type { BaseItemPerson } from '@jellyfin/sdk/lib/generated-client/models/base-item-person'
import { getPersonImageUrl } from '../lib/images'
import { sectionTitle } from '../lib/styles'

type CastRowProps = {
  people?: BaseItemPerson[] | null
}

/** Cast with headshots and roles. Renders nothing when there is no cast. */
export function CastRow({ people }: CastRowProps) {
  const named = (people ?? []).filter((person) => person.Name)
  const actors = named.filter(
    (person) => person.Type === 'Actor' || person.Type === 'GuestStar',
  )
  const cast = (actors.length > 0 ? actors : named).slice(0, 12)
  if (cast.length === 0) return null

  return (
    <section aria-labelledby="cast-heading">
      <h3 id="cast-heading" className={`${sectionTitle} mb-4`}>
        Cast
      </h3>
      <ul className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-4 p-0 sm:grid-cols-3">
        {cast.map((person) => {
          const image = getPersonImageUrl(person, 120)
          return (
            <li
              key={`${person.Id ?? person.Name}-${person.Role ?? person.Type}`}
              className="flex min-w-0 items-center gap-3"
            >
              <span className="relative block h-12 w-12 shrink-0 overflow-hidden rounded-full bg-[var(--surface-2)]">
                {image ? (
                  <img
                    src={image}
                    alt=""
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <span
                    aria-hidden
                    className="flex h-full w-full items-center justify-center text-lg font-semibold text-[var(--muted)]"
                  >
                    {(person.Name ?? '?').slice(0, 1)}
                  </span>
                )}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-white">
                  {person.Name}
                </span>
                {person.Role ? (
                  <span className="block truncate text-xs text-[var(--muted)]">
                    {person.Role}
                  </span>
                ) : null}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
