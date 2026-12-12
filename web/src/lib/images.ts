import { getImageApi } from '@jellyfin/sdk/lib/utils/api/image-api'
import { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type'
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'
import type { BaseItemPerson } from '@jellyfin/sdk/lib/generated-client/models/base-item-person'
import { getJellyfinApi } from './jellyfin'

function withApiKey(url: string | undefined): string | undefined {
  if (!url) return undefined
  const api = getJellyfinApi()
  const resolved = new URL(url, window.location.origin)
  if (api.accessToken && !resolved.searchParams.has('api_key')) {
    resolved.searchParams.set('api_key', api.accessToken)
  }
  return `${resolved.pathname}${resolved.search}`
}

export function getPrimaryImageUrl(
  item: BaseItemDto,
  maxWidth = 320,
): string | undefined {
  const api = getJellyfinApi()
  return withApiKey(
    getImageApi(api).getItemImageUrl(item, ImageType.Primary, { maxWidth }),
  )
}

export function getBackdropImageUrl(
  item: BaseItemDto,
  maxWidth = 1920,
): string | undefined {
  const api = getJellyfinApi()
  const imageApi = getImageApi(api)
  const backdrops = imageApi.getItemBackdropImageUrls(item, { maxWidth })
  if (backdrops[0]) return withApiKey(backdrops[0])
  return withApiKey(imageApi.getItemImageUrl(item, ImageType.Primary, { maxWidth }))
}

export function getPersonImageUrl(
  person: BaseItemPerson,
  maxWidth = 200,
): string | undefined {
  if (!person.Id || !person.PrimaryImageTag) return undefined
  const api = getJellyfinApi()
  return withApiKey(
    getImageApi(api).getItemImageUrlById(person.Id, ImageType.Primary, {
      maxWidth,
      tag: person.PrimaryImageTag,
    }),
  )
}

export function getThumbImageUrl(
  item: BaseItemDto,
  maxWidth = 480,
): string | undefined {
  const api = getJellyfinApi()
  const imageApi = getImageApi(api)
  const thumb = imageApi.getItemImageUrl(item, ImageType.Thumb, { maxWidth })
  if (thumb) return withApiKey(thumb)
  return getPrimaryImageUrl(item, maxWidth)
}
