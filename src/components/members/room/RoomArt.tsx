'use client'

import { StaticImg } from '@/components/site/StaticImg'
import type { Theme } from '@/lib/theme/theme'

import type { RoomPerson } from './room-people'
import { useRoomTheme } from './RoomMap'
import { useLastUsed } from './use-last-used'
import './room.css'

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
  return (
    <span className="mb-art" aria-hidden="true">
      <StaticImg
        className="mb-art__place"
        src={`/img/cuenta/sala-${theme}-1000.avif`}
        loading="lazy"
      />
      {who && <StaticImg className="mb-art__who" src={who.figure} loading="lazy" />}
    </span>
  )
}
