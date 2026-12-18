import { useMemo } from 'react'
import { wallPosterUrl, type WallPoster } from '../lib/signInWall'

const COLUMNS = 11
/** Each copy of a column must be taller than the wall so the loop never shows a gap. */
const MIN_PER_COLUMN = 12
/** Seconds per loop; staggered so neighbouring columns drift at different speeds. */
const DURATIONS = [150, 182, 164, 196, 170, 188, 158, 200, 176, 192, 166]

/**
 * Deal posters across the wall row by row. A title only comes around again after
 * the whole library has been used, so repeats land far off screen from each other
 * (the library is bigger than one screenful, so none show at the same time).
 */
function buildColumns(posters: WallPoster[]): WallPoster[][] {
  if (posters.length === 0) return []
  const perColumn = Math.max(MIN_PER_COLUMN, Math.ceil(posters.length / COLUMNS))
  return Array.from({ length: COLUMNS }, (_, column) =>
    Array.from(
      { length: perColumn },
      (_, row) => posters[(row * COLUMNS + column) % posters.length],
    ),
  )
}

/**
 * Tilted wall of library posters drifting behind the sign-in form, over a warm
 * aurora glow. With no remembered posters only the glow shows.
 */
export function SignInBackdrop({ posters }: { posters: WallPoster[] }) {
  const columns = useMemo(() => buildColumns(posters), [posters])

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="signin-aurora" />

      {columns.length > 0 ? (
        <div className="absolute inset-0 [perspective:1600px]">
          <div className="signin-wall">
            {columns.map((column, index) => (
              <div key={index} className="h-full overflow-hidden">
                <div
                  className="signin-wall-col"
                  style={{
                    animationDuration: `${DURATIONS[index % DURATIONS.length]}s`,
                    animationDirection: index % 2 ? 'reverse' : 'normal',
                  }}
                >
                  {[...column, ...column].map((poster, i) => (
                    <img
                      key={i}
                      src={wallPosterUrl(poster)}
                      alt=""
                      decoding="async"
                      className="aspect-[2/3] w-full rounded-lg bg-white/5 object-cover shadow-[0_12px_32px_rgba(0,0,0,0.65)]"
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Darken toward the edges and behind the copy so text stays readable. */}
      <div className="absolute inset-0 bg-[radial-gradient(120%_95%_at_65%_50%,rgba(10,10,10,0.3)_0%,rgba(10,10,10,0.68)_62%,rgba(10,10,10,0.94)_100%)]" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0a]/90 via-[#0a0a0a]/45 to-[#0a0a0a]/25" />
      <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#0a0a0a] to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#0a0a0a] to-transparent" />
      <div className="signin-grain absolute inset-0" />
    </div>
  )
}
