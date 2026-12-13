type ArtworkProps = {
  url: string
  /**
   * `cover` crops to fill. `frame` keeps the whole image visible over a
   * blurred copy of itself — used when the art's shape doesn't match the slot
   * (a portrait poster in a 16:9 card, or a 16:9 frame grab in a poster slot).
   */
  fit?: 'cover' | 'frame'
  eager?: boolean
}

/** Fills its (relative, overflow-hidden) parent with an image. Decorative. */
export function Artwork({ url, fit = 'cover', eager = false }: ArtworkProps) {
  const loading = eager ? 'eager' : 'lazy'

  if (fit === 'cover') {
    return (
      <img
        src={url}
        alt=""
        loading={loading}
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover"
      />
    )
  }

  return (
    <>
      <img
        src={url}
        alt=""
        loading={loading}
        decoding="async"
        className="absolute inset-0 h-full w-full scale-125 object-cover blur-xl brightness-50"
      />
      <img
        src={url}
        alt=""
        loading={loading}
        decoding="async"
        className="absolute inset-0 h-full w-full object-contain"
      />
    </>
  )
}
