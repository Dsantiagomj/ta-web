import { breedById, breedImage } from '@/lib/members/breeds'
import { characterFigure } from '@/lib/site/character-head'
import type { MeProfile } from '@/lib/site/me'

/** Un personaje tal como sale en la sala: de cuerpo entero. */
export type RoomPerson = {
  id: string
  name: string
  server: string | null
  breed: string
  figure: string
  readOnly: boolean
}

/** Los de la cuenta, en su orden (el principal primero). El provisional sin clase no tiene cuerpo. */
export const roomPeople = (profiles: readonly MeProfile[]): RoomPerson[] =>
  profiles.flatMap(({ id, name, server, breedId, gender, readOnly }) => {
    const breed = breedById(breedId)
    const figure = breed && characterFigure(breedImage(breed, gender))
    return breed && figure ? [{ id, name, server, breed: breed.name, figure, readOnly }] : []
  })
