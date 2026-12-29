import type { CSSProperties, ReactNode } from 'react'

import { cx } from '@/components/ui/cx'

import { classArt, classLoop, placeArt, type Place, type SceneClass } from '../../scene-art'
import { SceneImg } from '../../SceneImg'

export const Check = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path
      d="M3.5 8.5l3 3 6-7"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

/** El sitio donde pasa la escena; `focus` es la parte que se queda al recortar. */
export const Backdrop = ({
  place,
  focus = '50% 60%',
  later,
}: {
  place: Place
  focus?: string
  later?: boolean
}) => (
  <span className="scene__place" style={{ '--focus': focus } as CSSProperties}>
    <SceneImg art={placeArt(place)} sizes="(min-width: 64rem) 60vw, 190vw" later={later} />
  </span>
)

/** Una clase de Dofus 3: respira mientras corre la escena (scene-ui.ts). */
export const Fighter = ({ name }: { name: SceneClass }) => (
  <SceneImg art={classArt(name)} {...classLoop(name)} />
)

/** Dónde está de pie: el centro, lo alto que es y lo que sube del suelo, en % de la escena. */
interface Spot {
  x: number
  h: number
  b: number
}

/** Un personaje de pie. `narrow`, dónde va en el celular; `at`, cuándo entra, en milisegundos. */
export const Who = ({
  spot,
  narrow = spot,
  at = 0,
  flip,
  name,
  says,
  className,
  children,
}: {
  spot: Spot
  narrow?: Spot
  at?: number
  flip?: boolean
  name?: string
  says?: string
  className?: string
  children: ReactNode
}) => (
  <div
    className={cx('scene__who', flip && 'scene__flip', className)}
    style={
      {
        '--x': `${spot.x}%`,
        '--h': `${spot.h}%`,
        '--b': `${spot.b}%`,
        '--xm': `${narrow.x}%`,
        '--hm': `${narrow.h}%`,
        '--bm': `${narrow.b}%`,
        '--t': `${at}ms`,
      } as CSSProperties
    }
  >
    {children}
    {name && <b>{name}</b>}
    {says && <q>{says}</q>}
  </div>
)

/** Una línea ya marcada, en su turno. */
export const Done = ({ i, children }: { i: number; children: ReactNode }) => (
  <li style={{ '--i': i } as CSSProperties}>
    <span className="home-tick">
      <Check />
    </span>
    {children}
  </li>
)
