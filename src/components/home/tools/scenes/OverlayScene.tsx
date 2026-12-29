import type { ReactNode } from 'react'

import { PinIcon } from '@/components/game/icons'
import { formatCoordinates, travelCommand } from '@/lib/guides/coordinates'

import { npc, type Npc, type Place } from '../../scene-art'
import { SceneImg } from '../../SceneImg'
import { homeStrings } from '../../strings'
import { Backdrop, Fighter, Who } from './parts'

const s = homeStrings.scenes.overlay

/** Una coordenada que copia su /travel (overlay-ui.ts), como en la ventana de verdad. */
const Xy = ({ x, y }: { x: number; y: number }) => (
  <button
    type="button"
    className="scene-xy"
    data-travel={travelCommand({ x, y })}
    aria-label={s.copy(formatCoordinates({ x, y }))}
  >
    <PinIcon />
    {formatCoordinates({ x, y })}
  </button>
)

/** Los primeros pasos de «El receptáculo de los Dofus», cada uno en su sitio y con quien toca. */
const STEPS: {
  place: Place
  text: ReactNode
  who?: { art: Npc; name: string; h: number }
}[] = [
  {
    place: 'paso-1',
    text: (
      <>
        Habla con <strong>Fallanster</strong> <Xy x={4} y={-19} /> para empezar la misión.
      </>
    ),
    who: { art: 'fallanster', name: 'Fallanster', h: 62 },
  },
  {
    place: 'paso-2',
    text: (
      <>
        Atraviesa el puente de Pandala. Si ya hiciste «El despertar de Pandala», ve a{' '}
        <Xy x={19} y={-28} />
      </>
    ),
  },
  {
    place: 'paso-3',
    text: (
      <>
        Dirígete al <strong>Palacio de Bambú</strong> <Xy x={22} y={-29} /> y habla con Pandarín
        Sudopong.
      </>
    ),
    who: { art: 'pandarin', name: 'Pandarín Sudopong', h: 50 },
  },
  {
    place: 'paso-4',
    text: (
      <>
        Ve a <Xy x={20} y={-27} /> y entra a la casa para hablar con <strong>Surivitna</strong>.
      </>
    ),
    who: { art: 'surivitna', name: 'Surivitna', h: 54 },
  },
  {
    place: 'paso-5',
    text: (
      <>
        Habla con <strong>Chonayu</strong> <Xy x={22} y={-27} /> en la taberna del Fermenté y pídele
        una pinta del visionario.
      </>
    ),
    who: { art: 'chonayu-izquierda', name: 'Chonayu', h: 60 },
  },
  {
    place: 'paso-6',
    text: (
      <>
        Dirígete a Airedala, en <Xy x={19} y={-32} /> y habla con el asistente del chamán.
      </>
    ),
  },
  {
    place: 'paso-7',
    text: (
      <>
        Entra a la cueva oculta, detrás de la cascada en <Xy x={21} y={-33} /> y sube las escaleras.
      </>
    ),
  },
  {
    place: 'paso-8',
    text: (
      <>
        Dale doble clic a la pinta del visionario. Aparecerá el <strong>Fuego profético</strong>,
        que debes vencer.
      </>
    ),
    who: { art: 'fuego', name: 'Fuego profético', h: 52 },
  },
]

const Chevron = ({ back }: { back?: boolean }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path
      d={back ? 'M10 3 5 8l5 5' : 'm6 3 5 5-5 5'}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

/**
 * «Encima del juego» para probar: la ventana avanza y copia de verdad (overlay-ui.ts). Sus rótulos
 * van en data-*, así el trozo que la mueve no lleva textos.
 */
export const OverlayScene = () => {
  const [before, after] = s.where(STEPS.length)
  return (
    <div className="scene scene-game">
      <div aria-hidden="true">
        {STEPS.map(({ place, who }, i) => (
          <div key={place} className="scene-game__shot" data-on={i ? undefined : ''}>
            <Backdrop place={place} later={i > 0} />
            {who && (
              <Who
                spot={{ x: 41, h: who.h, b: 9 }}
                narrow={{ x: 72, h: Math.round(who.h * 0.56), b: 64 }}
                name={who.name}
              >
                <SceneImg art={npc(who.art)} later={i > 0} />
              </Who>
            )}
          </div>
        ))}
        <Who
          spot={{ x: 16, h: 58, b: 5 }}
          narrow={{ x: 25, h: 33, b: 64 }}
          name={homeStrings.tools.you}
          className="scene-game__you"
        >
          <Fighter name="xelor" />
        </Who>
      </div>
      <div
        className="scene-win"
        data-next={s.next}
        data-finish={s.finish}
        data-undo={s.undo}
        data-done={s.done}
        data-undone={s.undone}
        data-copied={s.copied}
      >
        <p className="scene-win__bar">{s.address}</p>
        <div className="scene-win__top">
          <p className="scene-win__title">{s.guide}</p>
          <p className="scene-win__where">
            {before}
            <span>1</span>
            {after}
          </p>
          <i className="scene-win__progress" aria-hidden="true" />
        </div>
        <div className="scene-win__steps">
          {STEPS.map(({ place, text }, i) => (
            <p key={place} hidden={i > 0}>
              {text}
            </p>
          ))}
        </div>
        <div className="scene-win__nav">
          <button type="button" className="scene-win__back" disabled>
            <Chevron back />
            {s.back}
          </button>
          <button type="button" className="scene-win__next">
            <span>{s.next}</span>
            <Chevron />
          </button>
        </div>
        <p className="scene-toast" role="status" />
      </div>
    </div>
  )
}
