#!/usr/bin/env node
/**
 * Cut 15s H.264/AAC movie previews into previews/{jellyfinItemId}.mp4.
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

function previewStartSec(itemId, runtimeSec) {
  const maxStart = Math.min(WINDOW_SEC, Math.max(0, runtimeSec - CLIP_SEC))
  if (maxStart <= 0) return 0
  let hash = 0
  for (let i = 0; i < itemId.length; i++) {
    hash = (hash * 31 + itemId.charCodeAt(i)) | 0
  }
  return ((Math.abs(hash) % 10_000) / 10_000) * maxStart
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
  `/Items?IncludeItemTypes=Movie&Recursive=true&Fields=Path,RunTimeTicks&EnableTotalRecordCount=false`,
)

const movies = (items.Items ?? []).filter((item) => item.Id && (!onlyId || item.Id === onlyId))
if (onlyId && movies.length === 0) {
  console.error(`No movie with id ${onlyId}`)
  process.exit(1)
}

console.log(`Found ${movies.length} movie(s). Output: ${outDir}`)

const ffmpegBin = resolveFfmpeg()
if (ffmpegBin === 'ffmpeg') {
  console.error(
    'ffmpeg not found. Install it (winget install Gyan.FFmpeg) or set FFMPEG_PATH in .env to ffmpeg.exe.\nSee previews/README.md.',
  )
}

console.log(`Using ffmpeg: ${ffmpegBin}`)

let made = 0
let skipped = 0
let failed = 0

for (const movie of movies) {
  const dest = path.join(outDir, `${movie.Id}.mp4`)
  if (!force && existsSync(dest)) {
    skipped += 1
    continue
  }

  const source = hostMediaPath(movie.Path, mediaRoot)
  if (!source) {
    console.warn(`Skip ${movie.Name}: media not on disk (${movie.Path})`)
    failed += 1
    continue
  }

  const runtimeSec = (movie.RunTimeTicks ?? 0) / 10_000_000
  const start = previewStartSec(movie.Id, runtimeSec)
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
    '0:a:0?',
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
    `${dryRun ? '[dry-run] ' : ''}ffmpeg  ${movie.Name}  start=${start.toFixed(1)}s  →  ${path.basename(dest)}`,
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
