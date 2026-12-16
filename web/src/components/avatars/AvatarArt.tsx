import type { AvatarDef } from '../../lib/avatars'

type AvatarArtProps = {
  avatar: AvatarDef
  className?: string
}

/** Renders a folder-based profile icon from /avatars/<category>/<file>. */
export function AvatarArt({ avatar, className }: AvatarArtProps) {
  if (!avatar.src) {
    return (
      <span
        className={`block bg-[#2a2a2a] ${className ?? ''}`}
        aria-hidden
      />
    )
  }

  return (
    <img
      src={avatar.src}
      alt=""
      draggable={false}
      className={`block h-full w-full object-cover ${className ?? ''}`}
    />
  )
}
