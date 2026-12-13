/** Curated YouTube creators shown on MelFlix home / YouTube section. */
export type YouTubeChannel = {
  id: string
  name: string
  handle?: string
}

export const YOUTUBE_CHANNELS: YouTubeChannel[] = [
  {
    id: 'UCo9ZZ04kIhN_8xGxvnjaduQ',
    name: 'Stephanie Soo',
    handle: '@StephanieSoo',
  },
  {
    id: 'UC0JJtK3m8pwy6rVgnBz47Rw',
    name: 'Rotten Mango',
    handle: '@RottenMango',
  },
  {
    id: 'UCeZeEFdjdL96kvWPW6T8QCA',
    name: 'cari can read',
    handle: '@caricanread',
  },
  {
    id: 'UCq6VFHwMzcMXbuKyG7SQYIg',
    name: 'penguinz0',
    handle: '@penguinz0',
  },
]
