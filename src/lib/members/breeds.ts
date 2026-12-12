// Las clases de DofusDB que un miembro puede escoger como avatar de su personaje. Una sola
// fuente para servidor y cliente: sin imports de servidor. Los ids y los nombres vienen de
// DofusDB (`/breeds?lang=es`); `slug` nombra sus cabezas en public/img/game/cabezas (una por
// sexo, del export de Dofus 3). El id 19 no existe en DofusDB.
export type Breed = { id: number; slug: string; name: string }

export const BREEDS: readonly Breed[] = [
  { id: 1, slug: 'feca', name: 'Feca' },
  { id: 2, slug: 'osamodas', name: 'Osamodas' },
  { id: 3, slug: 'anutrof', name: 'Anutrof' },
  { id: 4, slug: 'sram', name: 'Sram' },
  { id: 5, slug: 'xelor', name: 'Xelor' },
  { id: 6, slug: 'zurcarak', name: 'Zurcarák' },
  { id: 7, slug: 'aniripsa', name: 'Aniripsa' },
  { id: 8, slug: 'yopuka', name: 'Yopuka' },
  { id: 9, slug: 'ocra', name: 'Ocra' },
  { id: 10, slug: 'sadida', name: 'Sadida' },
  { id: 11, slug: 'sacrogrito', name: 'Sacrógrito' },
  { id: 12, slug: 'pandawa', name: 'Pandawa' },
  { id: 13, slug: 'tymador', name: 'Tymador' },
  { id: 14, slug: 'zobal', name: 'Zobal' },
  { id: 15, slug: 'steamer', name: 'Steamer' },
  { id: 16, slug: 'selotrop', name: 'Selotrop' },
  { id: 17, slug: 'hipermago', name: 'Hipermago' },
  { id: 18, slug: 'uginak', name: 'Uginak' },
  { id: 20, slug: 'forjalanza', name: 'Forjalanza' },
  { id: 21, slug: 'beliade', name: 'Belíade' },
]

/** El sexo del personaje: `m` (hombre) o `f` (mujer), como el selector ♂/♀ del juego. */
export const GENDERS = ['m', 'f'] as const
export type Gender = (typeof GENDERS)[number]

export const isGender = (value: unknown): value is Gender => value === 'm' || value === 'f'

const BY_ID = new Map(BREEDS.map((breed) => [breed.id, breed]))

export const breedById = (id: number | null | undefined): Breed | undefined =>
  id == null ? undefined : BY_ID.get(id)

/** `true` solo para un entero que es el id de una clase conocida. */
export const isBreedId = (value: unknown): value is number =>
  typeof value === 'number' && BY_ID.has(value)

/** La cabeza de la clase y el sexo (sin sexo, la de hombre): 64px, ya en WebP. */
export const breedImage = (breed: Breed, gender?: Gender | null): string =>
  `/img/game/cabezas/${breed.slug}-${gender === 'f' ? 'mujer' : 'hombre'}.webp`
