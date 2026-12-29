'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { CSSProperties } from 'react'

import { StaticImg } from '@/components/site/StaticImg'
import { showToast } from '@/components/ui/toast'
import { PICK_CHARACTER_EVENT } from '@/lib/checklists/progress/character'
import type { Theme } from '@/lib/theme/theme'

import { partyOf } from './party'
import { RoomMap, useRoomTheme } from './RoomMap'
import type { RoomPerson } from './room-people'
import { roomStrings as s } from './room-strings'
import { useLastUsed } from './use-last-used'
import './room.css'

/** Las pestañas en las que sale el grupo; en las demás, solo con quien se juega. */
const TOGETHER = ['resumen', 'personaje']

/** El encuadre de cada pestaña, por el final de su ruta (room.css, `data-view`). */
const viewOf = (pathname: string) => pathname.replace(/^\/cuenta\/?/, '').split('/')[0] || 'resumen'

/** Pide el cambio al botón de la cuenta, que es quien sincroniza y avisa. */
function play(id: string) {
  const asked = new CustomEvent(PICK_CHARACTER_EVENT, { detail: { id }, cancelable: true })
  if (window.dispatchEvent(asked)) showToast(s.unpicked)
}

/** Salta quien se pulsa. */
function jump(figure: HTMLElement) {
  figure.removeAttribute('data-jump')
  // Leer el tamaño reinicia la animación si ya estaba saltando.
  void figure.offsetWidth
  figure.setAttribute('data-jump', '')
}

/**
 * El nombre se lee entero siempre: si se sale de la sala (el borde de arriba, el derecho o la
 * diagonal de la izquierda), se mueve lo justo. Mide al enfocar o al pasar por encima.
 */
function keepNameInside(figure: HTMLElement) {
  const name = figure.querySelector<HTMLElement>('.mb-room__name')
  const room = figure.closest<HTMLElement>('.mb-room')
  const world = figure.closest<HTMLElement>('.mb-room__world')
  if (!name || !room || !world) return
  name.style.removeProperty('--nudge-x')
  name.style.removeProperty('--nudge-y')
  const gap = 8
  const frame = room.getBoundingClientRect()
  const box = name.getBoundingClientRect()
  const down = Math.max(0, frame.top + gap - box.top)
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
  const slant = parseFloat(getComputedStyle(room).getPropertyValue('--slant')) * rem
  const edge = frame.left + slant * (1 - (box.top + down - frame.top) / frame.height)
  const right = Math.min(0, frame.right - gap - box.right)
  const across = Math.max(right, edge + gap - box.left > 0 ? edge + gap - box.left : right)
  // El nombre vive dentro de la sala acercada: lo medido en pantalla se devuelve a su escala.
  const zoom = world.getBoundingClientRect().width / world.offsetWidth
  name.style.setProperty('--nudge-x', `${across / zoom}px`)
  name.style.setProperty('--nudge-y', `${down / zoom}px`)
}

/**
 * La sala de la cuenta (DESIGN.md, `/cuenta`): el merkasako del tema con tus personajes de pie. Cada
 * pestaña es un encuadre de la misma sala, así que cambiar de pestaña mueve la cámara (room.css).
 */
export function AccountRoom({
  people,
  theme: initial,
  premium,
}: {
  people: RoomPerson[]
  theme: Theme
  premium: boolean
}) {
  const view = viewOf(usePathname())
  const theme = useRoomTheme(initial, premium)
  const { activeId, recent } = useLastUsed()
  const party = partyOf(people, activeId, recent)
  const together = TOGETHER.includes(view)
  const shown = together ? party.shown : party.shown.slice(0, 1)
  return (
    <div className="mb-room" data-room={theme} data-view={view} data-party={shown.length}>
      {/* El dibujo es más grande que su ventana y cada nombre, más ancho que su figura. Que quepan
          en la sala lo mira tests/e2e/cuentas-sala.spec.ts. */}
      <div className="mb-room__world" data-layout-lint-ignore="">
        <RoomMap theme={theme} />
        <i className="mb-room__night" />
        <i className="mb-room__zaap" />
        <i className="mb-room__chest" />
        {shown.length === 0 && <i className="mb-room__spot" />}
        <div role="group" aria-label={s.party}>
          {shown.map((one, at) => (
            <button
              // El personaje es siempre el mismo elemento: al cambiar de sitio, camina.
              key={one.id}
              type="button"
              className="mb-room__who"
              data-at={at}
              data-locked={one.readOnly || undefined}
              aria-pressed={at === 0}
              aria-label={s.play(one.name, one.breed, one.server)}
              style={{ '--wait': `${at * -0.7}s` } as CSSProperties}
              onPointerEnter={(event) => keepNameInside(event.currentTarget)}
              onFocus={(event) => keepNameInside(event.currentTarget)}
              onClick={(event) => {
                jump(event.currentTarget)
                if (at > 0) play(one.id)
              }}
            >
              <span className="mb-room__body">
                <StaticImg src={one.figure} />
              </span>
              <span className="mb-room__name" aria-hidden="true">
                {one.name}
              </span>
            </button>
          ))}
        </div>
      </div>
      {together && party.rest > 0 && (
        <Link className="mb-room__more" href="/cuenta/personaje">
          {s.more(party.rest)}
        </Link>
      )}
    </div>
  )
}
