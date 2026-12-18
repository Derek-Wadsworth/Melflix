import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'

/**
 * Home category rows. Titles are matched against Jellyfin movie/series names.
 * Add a title here after it is scanned; disk folders stay under Movies/ and Shows/.
 */
export type LibraryCategory = {
  id: string
  name: string
  titles: string[]
}

export const LIBRARY_CATEGORIES: LibraryCategory[] = [
  {
    id: 'critically-acclaimed',
    name: 'Critically Acclaimed',
    titles: [
      'The Odyssey',
      'You Can See Everything',
      'A Beautiful Mind',
      'Frankenstein',
      'The Substance',
      'Oppenheimer',
      'Parasite',
      'Django Unchained',
      'The Batman',
      'A Star is Born',
      'Good Will Hunting',
      'Saving Mr. Banks',
      "Guillermo del Toro's Pinocchio",
      'Guillermo Del Toros Pinocchio',
      'La La Land',
      'The Grand Budapest Hotel',
      'The Social Network',
      'The Big Short',
      'Sherlock',
      'Arcane',
      'The Sixth Sense'
    ],
  },
  {
    id: 'sci-fi',
    name: 'Sci-Fi',
    titles: ['Project Hail Mary', 
      'The Martian', 
      'Rick and Morty',
      'Inception', 
      'Interstellar', 
      'Secret Level',
      'Love Death + Robots',
      'Star Trek', 
      'Star Trek Into Darkness', 
      'Blade Runner 2049',
      'Arrival',
      'Rogue One',  
      'Super 8'
     ],
  },
  {
    id: 'action',
    name: 'Action',
    titles: ['SkyFall',
      'Spectre',
       'Mission Impossible Ghost Protocol',
       'Mission Impossible Rogue Nation',
       'Mission Impossible Fallout',
       'Mission Impossible Dead Reckoning Part One',
       'Mission Impossible The Final Reckoning',
      ],
  },
  {
    id: 'rom-com',
    name: 'Romance and Comedy',
    titles: ['Knives Out', 
      'Glass Onion a Knives Out Mystery',
      'Wake Up Dead Man A Knives Out Mystery',
      'Eternity', 
      'Palm Springs',
      '500 Days of Summer', 
      'Meet Joe Black',
      'The Big Sick',
      'Mamma Mia'
    ],
  },
  {
    id: 'anime',
    name: 'Anime',
    titles: [
      'Fool Night',
      'Chainsaw Man',
      'Jujutsu Kaisen 0',
      'Jujutsu Kaisen',
      'Lord of Mysteries',
      'Demon Slayer: Kimetsu no Yaiba',
      'Demon Slayer: Kimetsu no Yaiba Infinity Castle',
      'Frieren',
      'Cyberpunk Edgerunners',
      'Death Note',
      'Solo Leveling',
      'Vinland Saga',
      'Fullmetal Alchemist Brotherhood'
    ],
  },
  {
    id: 'kids',
    name: 'Kids',
    titles: [
      'SpongeBob SquarePants',
      'The Wild Robot',
      'Puss in Boots the Last Wish',
      'Cars',
      'Kung Fu Panda',
      'Kung Fu Panda 2',
      'Kung Fu Panda 3',
      'How to Train Your Dragon',
      'Ratatouille',
      'Spider-Man: Into the Spider-Verse',
      'Spider-Man Into the Spider-Verse',
      'Spider-Man: Across the Spider-Verse',
      'Spider-Man Across the Spider-Verse',
      'The Incredibles',
      'Transformers One',
      'Tangled',
      'Lilo & Stitch',
    ],
  },
]

export function normalizeTitle(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function matchScore(itemName: string, alias: string): number {
  const name = normalizeTitle(itemName)
  const needle = normalizeTitle(alias)
  if (!name || !needle) return 0
  if (name === needle) return 100
  const paddedName = ` ${name} `
  const paddedNeedle = ` ${needle} `
  if (paddedName.includes(paddedNeedle)) {
    return 50 - Math.min(40, name.length - needle.length)
  }
  return 0
}

/** Pick library items for a category, keeping the configured title order. */
export function itemsForCategory(
  items: BaseItemDto[],
  category: LibraryCategory,
): BaseItemDto[] {
  const used = new Set<string>()
  const picked: BaseItemDto[] = []

  for (const alias of category.titles) {
    let best: BaseItemDto | undefined
    let bestScore = 0
    for (const item of items) {
      if (!item.Id || used.has(item.Id)) continue
      const score = matchScore(item.Name ?? '', alias)
      if (score > bestScore) {
        best = item
        bestScore = score
      }
    }
    if (best?.Id && bestScore > 0) {
      used.add(best.Id)
      picked.push(best)
    }
  }

  return picked
}
