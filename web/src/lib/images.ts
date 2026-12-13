import { getImageApi } from '@jellyfin/sdk/lib/utils/api/image-api'
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind'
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

/** Image URL for a known item id + tag (only call when the tag exists). */
function imageById(
  itemId: string,
  type: ImageType,
  tag: string,
  maxWidth: number,
): string | undefined {
  return withApiKey(
    getImageApi(getJellyfinApi()).getItemImageUrlById(itemId, type, {
      maxWidth,
      tag,
      quality: 90,
    }),
  )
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

/** Title-treatment logo (transparent PNG), falling back to the parent series. */
export function getLogoImageUrl(
  item: BaseItemDto,
  maxWidth = 640,
): string | undefined {
  const own = item.ImageTags?.Logo
  if (item.Id && own) return imageById(item.Id, ImageType.Logo, own, maxWidth)
  if (item.ParentLogoItemId && item.ParentLogoImageTag) {
    return imageById(
      item.ParentLogoItemId,
      ImageType.Logo,
      item.ParentLogoImageTag,
      maxWidth,
    )
  }
  return undefined
}

/** 2:3 poster art. Episodes use their series poster. Undefined when none exists. */
export function getPosterImageUrl(
  item: BaseItemDto,
  maxWidth = 360,
): string | undefined {
  if (
    item.Type === BaseItemKind.Episode &&
    item.SeriesId &&
    item.SeriesPrimaryImageTag
  ) {
    return imageById(
      item.SeriesId,
      ImageType.Primary,
      item.SeriesPrimaryImageTag,
      maxWidth,
    )
  }
  const tag = item.ImageTags?.Primary
  if (item.Id && tag) return imageById(item.Id, ImageType.Primary, tag, maxWidth)
  return undefined
}

export type WideImage = {
  url: string
  /** `poster` means only portrait art exists; frame it instead of cropping. */
  kind: 'wide' | 'poster'
  /** True when the artwork already has the title drawn on it. */
  titled: boolean
}

/**
 * Best 16:9 artwork for a thumbnail card or backdrop. Prefers real landscape
 * art and reports when the only thing available is a portrait poster.
 */
export function getWideImage(
  item: BaseItemDto,
  maxWidth = 640,
): WideImage | undefined {
  const wide = (url: string | undefined, titled = false): WideImage | undefined =>
    url ? { url, kind: 'wide', titled } : undefined
  const id = item.Id

  const thumb = item.ImageTags?.Thumb
  if (id && thumb) return wide(imageById(id, ImageType.Thumb, thumb, maxWidth), true)

  // Episodes and home videos keep a 16:9 frame grab as their primary image.
  const primary = item.ImageTags?.Primary
  const ratio = item.PrimaryImageAspectRatio
  const primaryIsWide =
    ratio != null
      ? ratio > 1.2
      : item.Type === BaseItemKind.Episode || item.Type === BaseItemKind.Video
  if (id && primary && primaryIsWide) {
    return wide(imageById(id, ImageType.Primary, primary, maxWidth))
  }

  const backdrop = item.BackdropImageTags?.[0]
  if (id && backdrop) {
    return wide(imageById(id, ImageType.Backdrop, backdrop, maxWidth))
  }

  if (item.ParentThumbItemId && item.ParentThumbImageTag) {
    return wide(
      imageById(
        item.ParentThumbItemId,
        ImageType.Thumb,
        item.ParentThumbImageTag,
        maxWidth,
      ),
      true,
    )
  }

  const parentBackdrop = item.ParentBackdropImageTags?.[0]
  if (item.ParentBackdropItemId && parentBackdrop) {
    return wide(
      imageById(
        item.ParentBackdropItemId,
        ImageType.Backdrop,
        parentBackdrop,
        maxWidth,
      ),
    )
  }

  const poster = getPosterImageUrl(item, Math.min(maxWidth, 480))
  return poster ? { url: poster, kind: 'poster', titled: true } : undefined
}
