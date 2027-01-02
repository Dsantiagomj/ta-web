import type { CSSProperties } from 'react'

import { StaticImg } from '@/components/site/StaticImg'
import { SideScene } from '@/components/site/side/SideScene'
import { characterFigure } from '@/lib/site/character-head'

import { SEAT_ID } from './seat'

type Person = { head: string | null }

/** Las casillas de la isla, los pies de cada uno en partes del mapa. La primera es la de quien mira. */
const SPOTS = [
  [0.525, 0.645],
  [0.605, 0.58],
  [0.445, 0.575],
  [0.525, 0.505],
  [0.645, 0.495],
  [0.405, 0.49],
  [0.58, 0.435],
  [0.47, 0.43],
] as const

const at = ([x, y]: readonly [number, number]) =>
  ({ '--x': x, '--y': y, '--z': Math.round(y * 100) }) as CSSProperties

/** Alguien de pie, de cuerpo entero. Sin clase no hay figura: solo su sombra. */
const Standing = ({ head }: Person) => {
  const figure = characterFigure(head)
  return figure && <StaticImg src={figure} />
}

/**
 * La escena de /grupo/<código>: quienes ya están, de pie en la isla, y, si quien mira puede entrar,
 * su sitio con luz. Ahí aparece el personaje que elige (JoinForm); ya dentro, el suyo.
 */
export function GroupScene({
  people,
  seat,
}: {
  people: Person[]
  /** Su sitio: vacío (`open`), ocupado por su personaje o, si no puede entrar, ninguno. */
  seat: 'open' | Person | null
}) {
  const spots = seat ? SPOTS.slice(1) : [...SPOTS.slice(1), SPOTS[0]]
  return (
    <SideScene place="island">
      {spots.slice(0, people.length).map((spot, index) => (
        <span key={index} className="gp-in" style={at(spot)}>
          <Standing head={people[index]!.head} />
        </span>
      ))}
      {seat === 'open' ? (
        <span id={SEAT_ID} className="gp-in gp-in--free" style={at(SPOTS[0])} />
      ) : (
        seat && (
          <span className="gp-in" style={at(SPOTS[0])}>
            <Standing head={seat.head} />
          </span>
        )
      )}
    </SideScene>
  )
}
