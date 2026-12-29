'use client'

import type { Theme } from '@/lib/theme/theme'

import { CutArt } from './CutArt'
import type { RoomPerson } from './room-people'
import { useRoomTheme } from './RoomMap'
import { useLastUsed } from './use-last-used'

/** Un corte de la sala del tema con quien se juega dentro: el dibujo de una tarjeta de la cuenta. */
export function RoomArt({
  people,
  theme: initial,
  premium,
}: {
  people: readonly RoomPerson[]
  theme: Theme
  premium: boolean
}) {
  const theme = useRoomTheme(initial, premium)
  const { activeId } = useLastUsed()
  const who = people.find(({ id }) => id === activeId) ?? people[0]
  return <CutArt place={`/img/cuenta/sala-${theme}-1000.avif`} person={who?.figure} />
}
