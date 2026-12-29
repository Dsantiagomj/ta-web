'use client'

import type { RoomPerson } from './room-people'
import { roomStrings as s } from './room-strings'
import { useLastUsed } from './use-last-used'

/** «Juegas con Lin · Tal Kasha», junto al plan: el activo de este navegador o el principal. */
export function PlayingAs({ people }: { people: Pick<RoomPerson, 'id' | 'name' | 'server'>[] }) {
  const { activeId } = useLastUsed()
  const who = people.find(({ id }) => id === activeId) ?? people[0]
  return <span className="mb-id__playing">{who ? s.playing(who.name, who.server) : s.nobody}</span>
}
