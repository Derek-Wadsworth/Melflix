import type { ReactNode, SVGProps } from 'react'

/**
 * Small hand-drawn icon set (24px grid, currentColor) so MelFlix needs no icon
 * dependency. Icons are decorative: label the button that wraps them.
 */
type IconProps = SVGProps<SVGSVGElement>

function Svg({ children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  )
}

export function PlayIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M7 4.2v15.6L20 12 7 4.2Z" fill="currentColor" strokeWidth={1.5} />
    </Svg>
  )
}

export function PauseIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none" />
      <rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none" />
    </Svg>
  )
}

export function PlusIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  )
}

export function CheckIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </Svg>
  )
}

export function ThumbUpIcon({ filled, ...props }: IconProps & { filled?: boolean }) {
  return (
    <Svg {...props}>
      <path
        d="M7.5 10.5 11 3.6c1.5 0 2.6 1.2 2.4 2.7L13 9.5h5.1a2 2 0 0 1 2 2.4l-1.2 6a2 2 0 0 1-2 1.6H7.5v-9Z"
        fill={filled ? 'currentColor' : 'none'}
      />
      <path d="M7.5 10.5H4.4a.9.9 0 0 0-.9.9v7.2c0 .5.4.9.9.9h3.1" />
    </Svg>
  )
}

export function ChevronDownIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="m6 9 6 6 6-6" />
    </Svg>
  )
}

export function ChevronLeftIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="m15 5-7 7 7 7" />
    </Svg>
  )
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="m9 5 7 7-7 7" />
    </Svg>
  )
}

export function SearchIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.2-4.2" />
    </Svg>
  )
}

export function BellIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6 10a6 6 0 1 1 12 0c0 4.5 1.6 5.8 2 6.5H4c.4-.7 2-2 2-6.5Z" />
      <path d="M10 19.5a2 2 0 0 0 4 0" />
    </Svg>
  )
}

export function InfoIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5M12 7.6v.1" />
    </Svg>
  )
}

export function CloseIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Svg>
  )
}

export function ArrowLeftIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M20 12H4.5M11 5.5 4.5 12l6.5 6.5" />
    </Svg>
  )
}

function SkipLabel() {
  return (
    <text
      x="12"
      y="15.6"
      textAnchor="middle"
      fontSize="7.5"
      fontWeight="700"
      fontFamily="Inter, Helvetica, Arial, sans-serif"
      fill="currentColor"
      stroke="none"
    >
      10
    </text>
  )
}

export function Back10Icon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3 12a9 9 0 1 0 9-9 9.7 9.7 0 0 0-6.7 2.7L3 8" strokeWidth={1.8} />
      <path d="M3 3v5h5" strokeWidth={1.8} />
      <SkipLabel />
    </Svg>
  )
}

export function Forward10Icon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M21 12a9 9 0 1 1-9-9 9.7 9.7 0 0 1 6.7 2.7L21 8" strokeWidth={1.8} />
      <path d="M21 3v5h-5" strokeWidth={1.8} />
      <SkipLabel />
    </Svg>
  )
}

export function VolumeIcon({
  level,
  ...props
}: IconProps & { level: 'muted' | 'low' | 'high' }) {
  return (
    <Svg {...props}>
      <path d="M4 9.5h3l4.5-4v13L7 14.5H4v-5Z" fill="currentColor" strokeWidth={1.5} />
      {level === 'muted' ? <path d="m15.5 9.5 5 5M20.5 9.5l-5 5" /> : null}
      {level !== 'muted' ? <path d="M15 9.2a4 4 0 0 1 0 5.6" /> : null}
      {level === 'high' ? <path d="M17.8 6.5a8 8 0 0 1 0 11" /> : null}
    </Svg>
  )
}

export function NextIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 5.2v13.6L15.5 12 5 5.2Z" fill="currentColor" strokeWidth={1.5} />
      <path d="M19 5v14" />
    </Svg>
  )
}

export function SubtitlesIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="M7 11.5h3M13 11.5h4M7 15h6M16 15h1" />
    </Svg>
  )
}

export function WatchTogetherIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20v-1.5A4.5 4.5 0 0 1 7 14h4a4.5 4.5 0 0 1 4.5 4.5V20" />
      <path d="M15.5 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.2a4.5 4.5 0 0 1 3 4.3V20" />
    </Svg>
  )
}

export function FullscreenIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    </Svg>
  )
}

export function ExitFullscreenIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
    </Svg>
  )
}

export function HomeIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="m4 11 8-7 8 7v8a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1v-8Z" />
    </Svg>
  )
}

export function FilmIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3.5" y="4" width="17" height="16" rx="2" />
      <path d="M8 4v16M16 4v16M3.5 9H8M3.5 15H8M16 9h4.500M16 15h4.5" />
    </Svg>
  )
}

export function TvIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3" y="5" width="18" height="12" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </Svg>
  )
}

export function ClipIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3" y="5.5" width="18" height="13" rx="3.5" />
      <path d="M10.2 9.2v5.600l4.800-2.800-4.800-2.800Z" fill="currentColor" strokeWidth={1.2} />
    </Svg>
  )
}

export function MusicIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M9 18V6.2l11-2.2V16" />
      <circle cx="7" cy="18" r="2.8" />
      <circle cx="18" cy="16" r="2.8" />
    </Svg>
  )
}

export function BookmarkIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4.2L6 20V5a1 1 0 0 1 1-1Z" />
    </Svg>
  )
}

export function EyeIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </Svg>
  )
}

export function EyeOffIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M9.9 5.8A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.7M6.6 6.9C4 8.6 2.5 12 2.5 12S6 18.5 12 18.5a9.4 9.4 0 0 0 4.7-1.3" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3.5 3.5l17 17" />
    </Svg>
  )
}

export function LockIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </Svg>
  )
}
