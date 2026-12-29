'use client'

import type { ReactNode } from 'react'

import type { Theme } from '@/lib/theme/theme'

import { RoomMap, useRoomTheme } from './RoomMap'
import './room.css'

/**
 * El merkasako del tema, con su luz. `view` es el encuadre (room.css, `data-view`) y `party`, cuántos
 * hay dentro: sin nadie, su sitio espera en el suelo. Lo que va dentro se mueve con la cámara;
 * `over` se queda quieto encima.
 */
export function RoomScene({
  theme: initial,
  premium,
  view,
  party,
  over,
  children,
}: {
  theme: Theme
  premium: boolean
  view: string
  party: number
  over?: ReactNode
  children: ReactNode
}) {
  const theme = useRoomTheme(initial, premium)
  return (
    <div className="mb-room" data-room={theme} data-view={view} data-party={party}>
      {/* El dibujo es más grande que su ventana y cada nombre, más ancho que su figura. Que quepan
          en la sala lo mira tests/e2e/cuentas-sala.spec.ts. */}
      <div className="mb-room__world" data-layout-lint-ignore="">
        <RoomMap theme={theme} />
        <i className="mb-room__night" />
        <i className="mb-room__zaap" />
        <i className="mb-room__chest" />
        {party === 0 && <i className="mb-room__spot" />}
        {children}
      </div>
      {over}
    </div>
  )
}
