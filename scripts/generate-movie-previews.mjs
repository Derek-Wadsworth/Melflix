#!/usr/bin/env node
/**
 * Cut 15s H.264/AAC previews for movies and TV shows into
 * previews/{jellyfinItemId}.mp4 (shows use the series id, cut from S01E01).
 * See previews/README.md.
 *
 *   node scripts/generate-movie-previews.mjs
 *   node scripts/generate-movie-previews.mjs --force --item abcdef...
 */

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const CLIP_SEC = 15
const WINDOW_SEC = 20 * 60
/** TV shows: start 2-12 min into the episode (skips recap/logos, avoids spoilers). */
const SHOW_MIN_START_SEC = 2 * 60
const SHOW_MAX_START_SEC = 12 * 60

function loadDotEnv() {
  const file = path.join(ROOT, '.env')
  if (!existsSync(file)) return
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq < 1) continue
    const key = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (!(key in process.env)) process.env[key] = value
  }
}

function argValue(flag) {
  const i = process.argv.indexOf(flag)
  return i >= 0 ? process.argv[i + 1] : undefined
}

function hasFlag(flag) {
  return process.argv.includes(flag)
}

/** Stable 0..1 fraction derived from an item id. */
function hashFraction(itemId) {
  let hash = 0
  for (let i = 0; i < itemId.length; i++) {
    hash = (hash * 31 + itemId.charCodeAt(i)) | 0
  }
  return (Math.abs(hash) % 10_000) / 10_000
}

function previewStartSec(itemId, runtimeSec) {
  const maxStart = Math.min(WINDOW_SEC, Math.max(0, runtimeSec - CLIP_SEC))
  if (maxStart <= 0) return 0
  return hashFraction(itemId) * maxStart
}

/** Series: stable start inside [2 min, 12 min]; short episodes use their middle. */
function showStartSec(seriesId, runtimeSec) {
  const latest = Math.min(SHOW_MAX_START_SEC, runtimeSec - CLIP_SEC - 5)
  if (latest < SHOW_MIN_START_SEC) {
    return Math.max(0, (runtimeSec - CLIP_SEC) / 2)
  }
  return SHOW_MIN_START_SEC + hashFraction(seriesId) * (latest - SHOW_MIN_START_SEC)
}

const LANG_ALIASES = {
  jpn: ['jpn', 'ja', 'jap'],
  chi: ['chi', 'zho', 'zh', 'cmn'],
  zho: ['chi', 'zho', 'zh', 'cmn'],
  eng: ['eng', 'en'],
}

/** Per-title preferred audio language (scripts/preview-audio.json). */
function loadAudioPrefs() {
  const file = path.join(ROOT, 'scripts', 'preview-audio.json')
  if (!existsSync(file)) return {}
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch (err) {
    console.warn(`Could not read ${file}:`, err instanceof Error ? err.message : err)
    return {}
  }
}

/**
 * ffmpeg audio selector (`0:a:N`) for the stream matching `lang`, using
 * Jellyfin's MediaStreams. Falls back to the first audio track.
 */
function audioMap(mediaStreams, lang) {
  const fallback = '0:a:0?'
  if (!lang) return fallback
  const wanted = LANG_ALIASES[lang.toLowerCase()] ?? [lang.toLowerCase()]
  const audio = (mediaStreams ?? []).filter((s) => s.Type === 'Audio')
  const pos = audio.findIndex((s) => wanted.includes(String(s.Language ?? '').toLowerCase()))
  if (pos < 0) {
    console.warn(`  no "${lang}" audio track found, using first track`)
    return fallback
  }
  return `0:a:${pos}`
}

/** First real episode (skips season 0 specials): S01E01, or lowest-numbered. */
async function firstEpisode(base, token, seriesId) {
  const res = await jellyfinGet(
    base,
    token,
    `/Shows/${seriesId}/Episodes?Fields=Path,RunTimeTicks,MediaStreams&EnableTotalRecordCount=false`,
  )
  const episodes = (res.Items ?? [])
    .filter((ep) => ep.Id && ep.Path && (ep.ParentIndexNumber ?? 1) > 0)
    .sort(
      (a, b) =>
        (a.ParentIndexNumber ?? 0) - (b.ParentIndexNumber ?? 0) ||
        (a.IndexNumber ?? 0) - (b.IndexNumber ?? 0),
    )
  return episodes[0] ?? null
}

function hostMediaPath(jellyfinPath, mediaRoot) {
  if (!jellyfinPath) return null
  const asIs = path.resolve(jellyfinPath)
  if (existsSync(asIs)) return asIs
  const unix = jellyfinPath.replace(/\\/g, '/')
  const prefix = '/media/'
  if (unix === '/media' || unix.startsWith(prefix)) {
    const rest = unix.slice('/media'.length).replace(/^\//, '')
    const mapped = path.join(mediaRoot, rest)
    if (existsSync(mapped)) return mapped
  }
  return existsSync(jellyfinPath) ? jellyfinPath : null
}

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: 'inherit', windowsHide: true })
    child.on('error', reject)
    child.on('exit', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`${cmd} exited ${code}`))
    })
  })
}

/** WinGet often installs ffmpeg under Packages without adding bin to PATH. */
function findWinGetFfmpeg() {
  const root = path.join(
    process.env.LOCALAPPDATA || '',
    'Microsoft',
    'WinGet',
    'Packages',
  )
  if (!existsSync(root)) return null
  try {
    for (const entry of readdirSync(root)) {
      if (!/ffmpeg/i.test(entry)) continue
      const pkg = path.join(root, entry)
      const stack = [pkg]
      while (stack.length) {
        const dir = stack.pop()
        let kids
        try {
          kids = readdirSync(dir)
        } catch {
          continue
        }
        for (const name of kids) {
          const full = path.join(dir, name)
          if (name.toLowerCase() === 'ffmpeg.exe') return full
          try {
            if (statSync(full).isDirectory()) stack.push(full)
          } catch {
            // skip
          }
        }
      }
    }
  } catch {
    return null
  }
  return null
}

/**
 * Prefer FFMPEG_PATH, then WinGet / common folders, then bare `ffmpeg` on PATH.
 */
function resolveFfmpeg() {
  const envPath = (process.env.FFMPEG_PATH || process.env.FFMPEG || '').trim()
  const winget = findWinGetFfmpeg()
  const candidates = [
    envPath,
    winget,
    path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe'),
    'C:\\ffmpeg\\bin\\ffmpeg.exe',
    'C:\\ffmpeg\\ffmpeg.exe',
    'C:\\Program Files\\ffmpeg\\bin\\ffmpeg.exe',
    'C:\\Program Files\\Jellyfin\\Server\\ffmpeg.exe',
  ].filter(Boolean)

  const existing = candidates.find((c) => existsSync(c))
  return existing || 'ffmpeg'
}

async function jellyfinGet(base, token, pathname) {
  const url = `${base}${pathname}`
  const res = await fetch(url, {
    headers: { 'X-Emby-Token': token, Accept: 'application/json' },
  })
  if (!res.ok) {
    throw new Error(`Jellyfin ${res.status} ${url}`)
  }
  return res.json()
}

loadDotEnv()

const force = hasFlag('--force')
const dryRun = hasFlag('--dry-run')
const onlyId = argValue('--item')?.trim()
const jellyfinUrl = (process.env.JELLYFIN_URL || 'http://localhost:8096').replace(/\/$/, '')
const token = process.env.JELLYFIN_API_KEY || process.env.JELLYFIN_TOKEN
const mediaRoot = path.resolve(ROOT, process.env.MELFLIX_MEDIA_PATH || './media')
const outDir = path.resolve(ROOT, process.env.MELFLIX_PREVIEWS_PATH || './previews')

if (!token) {
  console.error(
    'Set JELLYFIN_API_KEY in .env (Dashboard → API Keys) and retry.\nSee previews/README.md.',
  )
  process.exit(1)
}

mkdirSync(outDir, { recursive: true })

const items = await jellyfinGet(
  jellyfinUrl,
  token,
  `/Items?IncludeItemTypes=Movie,Series&Recursive=true&Fields=Path,RunTimeTicks,MediaStreams&EnableTotalRecordCount=false`,
)

const titles = (items.Items ?? []).filter((item) => item.Id && (!onlyId || item.Id === onlyId))
if (onlyId && titles.length === 0) {
  console.error(`No movie or show with id ${onlyId}`)
  process.exit(1)
}

console.log(`Found ${titles.length} title(s). Output: ${outDir}`)

const ffmpegBin = resolveFfmpeg()
if (ffmpegBin === 'ffmpeg') {
  console.error(
    'ffmpeg not found. Install it (winget install Gyan.FFmpeg) or set FFMPEG_PATH in .env to ffmpeg.exe.\nSee previews/README.md.',
  )
}

console.log(`Using ffmpeg: ${ffmpegBin}`)

const audioPrefs = loadAudioPrefs()

let made = 0
let skipped = 0
let failed = 0

for (const title of titles) {
  const dest = path.join(outDir, `${title.Id}.mp4`)
  if (!force && existsSync(dest)) {
    skipped += 1
    continue
  }

  const isShow = title.Type === 'Series'
  let sourceItem = title
  if (isShow) {
    try {
      sourceItem = await firstEpisode(jellyfinUrl, token, title.Id)
    } catch (err) {
      console.warn(`Skip ${title.Name}: episode lookup failed (${err instanceof Error ? err.message : err})`)
      failed += 1
      continue
    }
    if (!sourceItem) {
      console.warn(`Skip ${title.Name}: no episodes found`)
      failed += 1
      continue
    }
  }

  const source = hostMediaPath(sourceItem.Path, mediaRoot)
  if (!source) {
    console.warn(`Skip ${title.Name}: media not on disk (${sourceItem.Path})`)
    failed += 1
    continue
  }

  const runtimeSec = (sourceItem.RunTimeTicks ?? 0) / 10_000_000
  const start = isShow ? showStartSec(title.Id, runtimeSec) : previewStartSec(title.Id, runtimeSec)
  const audioLang = audioPrefs[title.Name]
  const audioSel = audioMap(sourceItem.MediaStreams, audioLang)
  const movie = isShow
    ? {
        ...title,
        Name: `${title.Name} (S${String(sourceItem.ParentIndexNumber ?? 1).padStart(2, '0')}E${String(sourceItem.IndexNumber ?? 1).padStart(2, '0')})`,
      }
    : title
  const args = [
    '-y',
    '-ss',
    start.toFixed(3),
    '-i',
    source,
    '-t',
    String(CLIP_SEC),
    '-map',
    '0:v:0',
    '-map',
    audioSel,
    '-c:v',
    'libx264',
    '-crf',
    '18',
    '-preset',
    'fast',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-ac',
    '2',
    '-movflags',
    '+faststart',
    dest,
  ]

  console.log(
    `${dryRun ? '[dry-run] ' : ''}ffmpeg  ${movie.Name}  start=${start.toFixed(1)}s  audio=${audioSel}${audioLang ? ` (${audioLang})` : ''}  →  ${path.basename(dest)}`,
  )
  if (dryRun) continue

  try {
    await run(ffmpegBin, args)
    made += 1
  } catch (err) {
    console.error(`Failed ${movie.Name}:`, err instanceof Error ? err.message : err)
    failed += 1
  }
}

console.log(`Done. encoded=${made} skipped=${skipped} failed=${failed}`)
