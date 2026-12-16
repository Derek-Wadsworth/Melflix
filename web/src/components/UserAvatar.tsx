import { getAvatarById } from '../lib/avatars'
import { AvatarArt } from './avatars/AvatarArt'

type UserAvatarProps = {
  avatarId: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
  alt?: string
}

const SIZE = {
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-24 w-24',
  xl: 'h-36 w-36 sm:h-44 sm:w-44',
}

/** Circular MelFlix profile avatar. */
export function UserAvatar({
  avatarId,
  size = 'sm',
  className = '',
  alt = 'Profile avatar',
}: UserAvatarProps) {
  const avatar = getAvatarById(avatarId)
  return (
    <span
      role="img"
      aria-label={alt}
      className={`inline-flex shrink-0 overflow-hidden rounded-full ${SIZE[size]} ${className}`}
    >
      <AvatarArt avatar={avatar} className="h-full w-full" />
    </span>
  )
}
