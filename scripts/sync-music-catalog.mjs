#!/usr/bin/env node
/**
 * Sync MelFlix YouTube catalogs via yt-dlp (no Data API / quota):
 *   - Music genre playlists → web/src/data/musicCatalog.json
 *   - Curated YouTube channels → web/src/data/channelCatalog.json
 *
 *   node scripts/sync-music-catalog.mjs
 *   node scripts/sync-music-catalog.mjs --playlist PLZJ1agKCcjVM
 *   node scripts/sync-music-catalog.mjs --channels-only
 *   node scripts/sync-music-catalog.mjs --music-only
 *
 * Requires: yt-dlp on PATH (https://github.com/yt-dlp/yt-dlp)
 */

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PLAYLISTS_TS = path.join(ROOT, 'web/src/lib/musicPlaylists.ts')
const CHANNELS_TS = path.join(ROOT, 'web/src/lib/youtubeChannels.ts')
const OUT_DIR = path.join(ROOT, 'web/src/data')
const MUSIC_OUT = path.join(OUT_DIR, 'musicCatalog.json')
const CHANNEL_OUT = path.join(OUT_DIR, 'channelCatalog.json')
/** How many video URLs to enrich per yt-dlp process. */
const META_BATCH = 20
/** Cap channel rows so carousels stay comparable to Atom (~15–30). */
const CHANNEL_VIDEO_LIMIT = 30

function hasFlag(flag) {
  return process.argv.includes(flag)
}

function argValue(flag) {
  const i = process.argv.indexOf(flag)
  if (i < 0 || i + 1 >= process.argv.length) return null
  return process.argv[i + 1]
}

/** Parse `{ id: 'PLxxx', name: 'Genre' }` entries from musicPlaylists.ts */
function loadPlaylistsFromTs() {
  const src = readFileSync(PLAYLISTS_TS, 'utf8')
  const playlists = []
  const re = /\{\s*id:\s*['"]([^'"]+)['"]\s*,\s*name:\s*['"]([^'"]+)['"]\s*\}/g
  for (const match of src.matchAll(re)) {
    playlists.push({ id: match[1], name: match[2] })
  }
  if (playlists.length === 0) {
    throw new Error(`No playlists found in ${PLAYLISTS_TS}`)
  }
  return playlists
}

/** Parse channel objects from youtubeChannels.ts */
function loadChannelsFromTs() {
  const src = readFileSync(CHANNELS_TS, 'utf8')
  const channels = []
  const re =
    /\{\s*id:\s*['"]([^'"]+)['"]\s*,\s*name:\s*['"]([^'"]+)['"]\s*,\s*handle:\s*['"]([^'"]+)['"]\s*,?\s*\}/g
  for (const match of src.matchAll(re)) {
    channels.push({ id: match[1], name: match[2], handle: match[3] })
  }
  if (channels.length === 0) {
    throw new Error(`No channels found in ${CHANNELS_TS}`)
  }
  return channels
}

function runYtDlp(args) {
  return new Promise((resolve, reject) => {
    const child = spawn('yt-dlp', args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk) => {
      stdout += chunk
    })
    child.stderr.on('data', (chunk) => {
      stderr += chunk
    })
    child.on('error', (err) => {
      if (err.code === 'ENOENT') {
        reject(
          new Error(
            'yt-dlp not found on PATH. Install from https://github.com/yt-dlp/yt-dlp',
          ),
        )
        return
      }
      reject(err)
    })
    child.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`yt-dlp exited ${code}${stderr.trim() ? `: ${stderr.trim()}` : ''}`))
        return
      }
      resolve({ stdout, stderr })
    })
  })
}

async function fetchFlatJson(url, extraArgs = []) {
  const { stdout } = await runYtDlp(['--flat-playlist', '--no-warnings', '-J', ...extraArgs, url])
  try {
    return JSON.parse(stdout)
  } catch (err) {
    throw new Error(
      `Could not parse yt-dlp JSON for ${url}: ${err instanceof Error ? err.message : err}`,
    )
  }
}

/**
 * Fetch view_count / channel for video ids (batched).
 */
async function enrichMetadata(videos) {
  if (videos.length === 0) return

  const byId = new Map(videos.map((v) => [v.id, v]))
  for (let i = 0; i < videos.length; i += META_BATCH) {
    const batch = videos.slice(i, i + META_BATCH)
    const urls = batch.map((v) => `https://www.youtube.com/watch?v=${v.id}`)
    const { stdout } = await runYtDlp([
      '--skip-download',
      '--no-warnings',
      '--print',
      '%(id)s\t%(view_count)s\t%(channel)s\t%(channel_id)s\t%(timestamp)s',
      ...urls,
    ])

    for (const line of stdout.split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed) continue
      const [id, viewsRaw, channel, channelId, timestampRaw] = trimmed.split('\t')
      const video = byId.get(id)
      if (!video) continue
      const views = Number(viewsRaw)
      if (Number.isFinite(views)) video.viewCount = views
      if (channel && channel !== 'NA') video.channelName = channel.trim()
      if (channelId && channelId !== 'NA') video.channelId = channelId.trim()
      const ts = Number(timestampRaw)
      if (Number.isFinite(ts) && ts > 0) {
        video.publishedAt = new Date(ts * 1000).toISOString()
      }
    }
  }
}

function publishedAt(entry) {
  if (typeof entry.timestamp === 'number' && Number.isFinite(entry.timestamp)) {
    return new Date(entry.timestamp * 1000).toISOString()
  }
  if (typeof entry.upload_date === 'string' && /^\d{8}$/.test(entry.upload_date)) {
    const y = entry.upload_date.slice(0, 4)
    const m = entry.upload_date.slice(4, 6)
    const d = entry.upload_date.slice(6, 8)
    return `${y}-${m}-${d}T00:00:00.000Z`
  }
  return ''
}

function mapEntry(entry) {
  const id = entry.id || entry.url?.match(/[?&]v=([\w-]{11})/)?.[1]
  if (!id || typeof id !== 'string') return null
  const views = Number(entry.view_count ?? entry.viewCount ?? 0)
  return {
    id,
    title: (entry.title || 'Untitled').trim() || 'Untitled',
    publishedAt: publishedAt(entry),
    // Stable CDN URL — yt-dlp signed sqp/rs thumbs expire and break cards.
    thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    channelId: entry.channel_id || entry.uploader_id || '',
    channelName: (entry.channel || entry.uploader || 'YouTube').trim() || 'YouTube',
    description: typeof entry.description === 'string' ? entry.description : undefined,
    viewCount: Number.isFinite(views) ? views : 0,
  }
}

function collectVideos(dump, limit = Infinity) {
  const rawEntries = Array.isArray(dump.entries) ? dump.entries : []
  const videos = []
  const seen = new Set()
  for (const entry of rawEntries) {
    if (!entry || entry.ie_key === 'YoutubeTab') continue
    const video = mapEntry(entry)
    if (!video || seen.has(video.id)) continue
    seen.add(video.id)
    videos.push(video)
    if (videos.length >= limit) break
  }
  return videos
}

async function syncPlaylist(playlist) {
  process.stdout.write(`  ${playlist.name} (${playlist.id})… `)
  const dump = await fetchFlatJson(
    `https://www.youtube.com/playlist?list=${playlist.id}`,
  )
  const videos = collectVideos(dump)
  process.stdout.write(`${videos.length} videos, fetching views… `)
  await enrichMetadata(videos)
  videos.sort((a, b) => b.viewCount - a.viewCount)
  const withViews = videos.filter((v) => v.viewCount > 0).length
  console.log(`ok (${withViews}/${videos.length} have view counts)`)

  return {
    id: playlist.id,
    name: playlist.name,
    syncedAt: new Date().toISOString(),
    videos,
  }
}

/** UC… channel id → UU… “uploads” playlist (works when /videos tab is missing). */
function uploadsPlaylistId(channelId) {
  if (channelId.startsWith('UC') && channelId.length >= 24) {
    return `UU${channelId.slice(2)}`
  }
  return null
}

async function syncChannel(channel) {
  const handle = channel.handle?.startsWith('@')
    ? channel.handle
    : channel.handle
      ? `@${channel.handle}`
      : null
  const tabUrl = handle
    ? `https://www.youtube.com/${handle}/videos`
    : `https://www.youtube.com/channel/${channel.id}/videos`
  const uploadsId = uploadsPlaylistId(channel.id)
  const uploadsUrl = uploadsId
    ? `https://www.youtube.com/playlist?list=${uploadsId}`
    : null

  process.stdout.write(`  ${channel.name}… `)
  let dump
  try {
    dump = await fetchFlatJson(tabUrl, ['--playlist-end', String(CHANNEL_VIDEO_LIMIT)])
  } catch (err) {
    if (!uploadsUrl) throw err
    process.stdout.write('no /videos tab, using uploads playlist… ')
    dump = await fetchFlatJson(uploadsUrl, ['--playlist-end', String(CHANNEL_VIDEO_LIMIT)])
  }
  const videos = collectVideos(dump, CHANNEL_VIDEO_LIMIT)
  process.stdout.write(`${videos.length} videos, fetching views… `)
  await enrichMetadata(videos)
  // Channel rows keep upload order from yt-dlp (newest first typically).
  const withViews = videos.filter((v) => v.viewCount > 0).length
  console.log(`ok (${withViews}/${videos.length} have view counts)`)

  return {
    id: channel.id,
    name: channel.name,
    syncedAt: new Date().toISOString(),
    videos,
  }
}

async function syncMusic(onlyId) {
  let playlists = loadPlaylistsFromTs().filter((p) => p.id.trim())
  if (onlyId) {
    playlists = playlists.filter((p) => p.id === onlyId)
    if (playlists.length === 0) {
      throw new Error(`Playlist id not in musicPlaylists.ts: ${onlyId}`)
    }
  }

  console.log(`Syncing ${playlists.length} Music playlist(s) with yt-dlp…`)
  const previous = existsSync(MUSIC_OUT)
    ? JSON.parse(readFileSync(MUSIC_OUT, 'utf8'))
    : { playlists: [] }
  const byId = new Map((previous.playlists || []).map((p) => [p.id, p]))

  for (const playlist of playlists) {
    try {
      byId.set(playlist.id, await syncPlaylist(playlist))
    } catch (err) {
      console.error(`\nFAILED ${playlist.name}: ${err instanceof Error ? err.message : err}`)
      process.exitCode = 1
    }
  }

  const ordered = loadPlaylistsFromTs()
    .filter((p) => p.id.trim())
    .map((p) => byId.get(p.id))
    .filter(Boolean)

  mkdirSync(OUT_DIR, { recursive: true })
  const catalog = {
    generatedAt: new Date().toISOString(),
    generator: 'scripts/sync-music-catalog.mjs',
    playlists: ordered,
  }
  writeFileSync(MUSIC_OUT, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8')
  console.log(`Wrote ${MUSIC_OUT}`)
  for (const p of ordered) {
    const top = p.videos[0]
    console.log(
      `  - ${p.name}: ${p.videos.length}` +
        (top ? ` (top: ${top.viewCount.toLocaleString()} — ${top.title})` : ''),
    )
  }
}

async function syncChannels() {
  const channels = loadChannelsFromTs()
  console.log(`Syncing ${channels.length} YouTube channel(s) with yt-dlp…`)
  const previous = existsSync(CHANNEL_OUT)
    ? JSON.parse(readFileSync(CHANNEL_OUT, 'utf8'))
    : { channels: [] }
  const byId = new Map((previous.channels || []).map((c) => [c.id, c]))

  for (const channel of channels) {
    try {
      byId.set(channel.id, await syncChannel(channel))
    } catch (err) {
      console.error(`\nFAILED ${channel.name}: ${err instanceof Error ? err.message : err}`)
      process.exitCode = 1
    }
  }

  const ordered = channels.map((c) => byId.get(c.id)).filter(Boolean)
  mkdirSync(OUT_DIR, { recursive: true })
  const catalog = {
    generatedAt: new Date().toISOString(),
    generator: 'scripts/sync-music-catalog.mjs',
    channels: ordered,
  }
  writeFileSync(CHANNEL_OUT, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8')
  console.log(`Wrote ${CHANNEL_OUT}`)
  for (const c of ordered) {
    console.log(`  - ${c.name}: ${c.videos.length}`)
  }
}

async function main() {
  const onlyPlaylist = argValue('--playlist')
  const channelsOnly = hasFlag('--channels-only')
  const musicOnly = hasFlag('--music-only') || Boolean(onlyPlaylist)

  if (!channelsOnly) {
    await syncMusic(onlyPlaylist)
  }
  if (!musicOnly) {
    await syncChannels()
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
