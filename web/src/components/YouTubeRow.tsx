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
}

/** A carousel of one channel's latest uploads. */
export function YouTubeRow({ videos, ...props }: YouTubeRowProps) {
  return (
    <Row
      {...props}
      shape="thumb"
      items={videos}
      skeletonCaption
      emptyLabel="No videos yet."
      getKey={(video) => video.id}
      renderItem={(video) => <YouTubeCard video={video} />}
    />
  )
}
