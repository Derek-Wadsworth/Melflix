/**
 * Manual tags for YouTube videos (genres, vibes, etc.).
 * Keys are YouTube video ids. Search matches these even when they are not in the title.
 *
 * Example:
 *   'dQw4w9WgXcQ': ['deep house', 'melodic'],
 */
export const YOUTUBE_VIDEO_TAGS: Record<string, string[]> = {
  // 'xxxxxxxxxxx': ['tech house', 'peak time'],
}

export function tagsForVideo(videoId: string): string[] {
  const tags = YOUTUBE_VIDEO_TAGS[videoId]
  if (!tags?.length) return []
  return tags.map((tag) => tag.trim()).filter(Boolean)
}
