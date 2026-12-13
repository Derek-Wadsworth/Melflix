import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'
import { PosterCard } from './PosterCard'
import { Row, type RowShape } from './Row'

type MediaRowProps = {
  title: string
  titleTo?: string
  shape?: RowShape
  items?: BaseItemDto[]
  isLoading?: boolean
  isError?: boolean
  hideWhenEmpty?: boolean
  emptyLabel?: string
}

/** A carousel of library titles. */
export function MediaRow({ shape = 'thumb', ...props }: MediaRowProps) {
  return (
    <Row
      {...props}
      shape={shape}
      getKey={(item) => item.Id!}
      renderItem={(item) => <PosterCard item={item} variant={shape} />}
    />
  )
}
