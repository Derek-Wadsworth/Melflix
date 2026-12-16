import type { YouTubeVideo } from '../lib/youtube'
import { Row } from './Row'
import { YouTubeCard } from './YouTubeCard'

type YouTubeRowProps = {
  title: string
  titleTo?: string
  videos?: YouTubeVideo[]
  isLoading?: boolean
  isError?: boolean
  hideWhenEmpty?: boolean
  /** Show uploader name under each title (mixed playlists). */
  showChannel?: boolean
  /** Watch-page back link when opened from this row. */
  watchFrom?: string
}

/** A carousel of YouTube videos (channel uploads or playlist items). */
export function YouTubeRow({
  videos,
  showChannel = false,
  watchFrom,
  ...props
}: YouTubeRowProps) {
  return (
    <Row
      {...props}
      shape="thumb"
      items={videos}
      skeletonCaption
      emptyLabel="No videos yet."
      getKey={(video) => video.id}
      renderItem={(video) => (
        <YouTubeCard video={video} showChannel={showChannel} backTo={watchFrom} />
      )}
    />
  )
}
