import { Api, Jellyfin } from '@jellyfin/sdk'
import { getUserApi } from '@jellyfin/sdk/lib/utils/api/user-api'
import type { UserDto } from '@jellyfin/sdk/lib/generated-client/models/user-dto'
import { getDeviceId } from './session'

/** Same-origin path proxied to Jellyfin in Vite / Caddy. */
export const JELLYFIN_BASE_PATH =
  import.meta.env.VITE_JELLYFIN_BASE?.replace(/\/$/, '') || '/jellyfin'

const APP_VERSION = '0.1.0'

const jellyfin = new Jellyfin({
  clientInfo: {
    name: 'MelFlix',
    version: APP_VERSION,
  },
  deviceInfo: {
    name: 'MelFlix Web',
    id: getDeviceId(),
  },
})

let apiSingleton: Api | null = null

export function createJellyfinApi(accessToken?: string): Api {
  apiSingleton = jellyfin.createApi(JELLYFIN_BASE_PATH, accessToken)
  return apiSingleton
}

export function getJellyfinApi(): Api {
  if (!apiSingleton) {
    apiSingleton = createJellyfinApi()
  }
  return apiSingleton
}

export function setJellyfinApi(api: Api): void {
  apiSingleton = api
}

export async function loginWithPassword(
  username: string,
  password: string,
): Promise<{ api: Api; user: UserDto; accessToken: string }> {
  const api = createJellyfinApi()
  const { data } = await api.authenticateUserByName(username, password)

  const accessToken = data.AccessToken
  const user = data.User
  if (!accessToken || !user?.Id || !user.Name) {
    throw new Error('Jellyfin login succeeded but returned an incomplete session.')
  }

  setJellyfinApi(api)
  return { api, user, accessToken }
}

export async function fetchCurrentUser(api: Api = getJellyfinApi()): Promise<UserDto> {
  const { data } = await getUserApi(api).getCurrentUser()
  return data
}

export async function logoutJellyfin(api: Api = getJellyfinApi()): Promise<void> {
  try {
    await api.logout()
  } finally {
    apiSingleton = createJellyfinApi()
  }
}
