'use client'

import { type CSSProperties, type KeyboardEvent, useEffect, useLayoutEffect, useRef } from 'react'

import { ArrowIcon } from '@/components/site/icons'
import { cx } from '@/components/ui/cx'
import type { IndexDofus } from '@/lib/dofus-guides/index-view'

import { dofusIndexIslandStrings as s } from './index-island-strings'
import { FULL_WIDTH, PlaceImage } from './PlaceImage'
import { sway, trail, type Point } from './trail'

/** Lo que la escena necesita de cada Dofus. */
export type SceneDofus = Pick<
  IndexDofus,
  'name' | 'slug' | 'href' | 'color' | 'work' | 'level' | 'egg' | 'place' | 'steps' | 'search'
>

/** Lo que se ve y lo que había antes, que se queda debajo mientras lo nuevo aparece. */
export interface SceneState {
  at: number
  /** Cuántas veces ha cambiado: 0, tal como lo pintó el servidor. */
  turn: number
  /** Sin ello se vuelve de su guía: su lugar, su huevo y su nombre ya se veían (travel-script.ts). */
  before?: number
}

const QUEST_ICON = '/img/game/mision.webp'
/** Desde aquí el huevo va al lado de sus paradas y el camino termina en él. */
const SIDE_BY_SIDE = '(min-width: 64rem)'
/** En el móvil salen las seis primeras; en una ventana baja, un camino de once o más se corta. */
const SHORT_LIST = 6
const LONG_LIST = 11

/** El centro de un elemento dentro de la escena. offset* no ve las animaciones. */
function centerIn(scene: HTMLElement, element: HTMLElement): Point {
  let x = element.offsetWidth / 2
  let y = element.offsetHeight / 2
  let box: HTMLElement | null = element
  while (box && box !== scene) {
    x += box.offsetLeft
    y += box.offsetTop
    box = box.offsetParent as HTMLElement | null
  }
  return [x, y]
}

function drawTrail(scene: HTMLElement) {
  const stops = [...scene.querySelectorAll<HTMLElement>('.dscene__stop img')]
    .filter((icon) => icon.offsetParent)
    .map((icon) => centerIn(scene, icon))
  const egg = scene.querySelector<HTMLElement>('.dscene__egg')
  const beside = egg && window.matchMedia(SIDE_BY_SIDE).matches
  const path = trail(
    stops,
    beside ? { center: centerIn(scene, egg), width: egg.offsetWidth } : undefined,
  )
  for (const line of scene.querySelectorAll('.dscene__trail path')) line.setAttribute('d', path)
}

/** Lo que se hace, en orden: una parada por logro o por misión. */
function Steps({ dofus }: { dofus: SceneDofus }) {
  const { title, href, steps, more } = dofus.steps
  const hidden = steps.length > SHORT_LIST
  return (
    <div className="dscene__steps">
      <h3 className="dscene__steps-t">{href ? <a href={href}>{title}</a> : title}</h3>
      <ol className="dscene__list" role="list">
        {steps.map((step, index) => {
          const body = (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- icono ya convertido */}
              <img src={step.icon ?? QUEST_ICON} width={58} height={58} alt="" />
              <span>
                <b>{step.name}</b>
                {step.meta && <small>{step.meta}</small>}
              </span>
            </>
          )
          return (
            <li
              key={index}
              className="dscene__stop"
              style={{ '--o': index, '--x': steps.length > 1 ? sway(index) : 0 } as CSSProperties}
            >
              <a href={step.href}>{body}</a>
            </li>
          )
        })}
      </ol>
      {(more > 0 || hidden) && (
        <a
          className={cx('dscene__more', !more && 'dscene__more--cut')}
          href={dofus.href}
          data-hidden={hidden ? '' : undefined}
        >
          {more > 0 && <span className="dscene__more-n">{s.more(more)}</span>}
          {hidden && <span className="dscene__more-r">{s.rest}</span>}
        </a>
      )}
    </div>
  )
}

/** Los huevos en fila: un solo alto del tabulador, y dentro se anda con las flechas. */
function EggRow({
  dofus,
  pick,
  onPick,
}: {
  dofus: SceneDofus[]
  pick: number
  onPick: (index: number) => void
}) {
  const row = useRef<HTMLDivElement>(null)
  const moved = useRef(false)

  // El desplazamiento de la fila en el móvil: el huevo elegido, en el centro.
  useEffect(() => {
    const strip = row.current!
    const egg = strip.children[pick] as HTMLElement | undefined
    if (!egg) return
    const still = !moved.current || matchMedia('(prefers-reduced-motion: reduce)').matches
    moved.current = true
    strip.scrollTo({
      left: egg.offsetLeft + egg.offsetWidth / 2 - strip.clientWidth / 2,
      behavior: still ? 'instant' : 'smooth',
    })
  }, [pick])

  const walk = (event: KeyboardEvent) => {
    const last = dofus.length - 1
    const target = {
      ArrowRight: Math.min(last, pick + 1),
      ArrowLeft: Math.max(0, pick - 1),
      Home: 0,
      End: last,
    }[event.key]
    if (target === undefined) return
    event.preventDefault()
    onPick(target)
    ;(row.current!.children[target] as HTMLElement).focus({ preventScroll: true })
  }
  // En cuanto alguien toca la fila llegan los huevos grandes que faltan.
  const warm = () => {
    for (const { place } of dofus) if (place) new Image().src = place.egg
  }

  return (
    <div className="dscene__row">
      <div
        ref={row}
        className="dscene__eggs"
        role="toolbar"
        aria-label={s.pick}
        onKeyDown={walk}
        onPointerEnter={warm}
      >
        {dofus.map(({ slug, name, egg }, index) => (
          <button
            key={slug}
            type="button"
            title={name}
            aria-label={name}
            aria-pressed={index === pick}
            tabIndex={index === pick ? 0 : -1}
            onClick={() => onPick(index)}
          >
            {/* El elegido crece y sobresale de su botón a propósito: la maquetación no lo cuenta. */}
            {egg && (
              // eslint-disable-next-line @next/next/no-img-element -- huevo ya convertido
              <img src={egg} width={128} height={128} alt="" data-layout-lint-ignore="" />
            )}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * La escena del índice (DESIGN.md, Dofus guides index): un Dofus en su lugar del juego, con el
 * camino de lo que se hace para conseguirlo, que termina en su huevo, y la fila para elegir otro.
 * El servidor pinta la primera; la fila solo existe con JavaScript.
 */
export function DofusScene({
  dofus,
  pick,
  state,
  onPick,
}: {
  dofus: SceneDofus[]
  /** El elegido en la fila, que se marca antes de que su paisaje termine de llegar. */
  pick: number
  state: SceneState
  onPick: (index: number) => void
}) {
  const scene = useRef<HTMLElement>(null)
  const shown = dofus[state.at]!
  const { turn, before } = state

  // El trazo del camino se mide sobre lo pintado: las paradas y el huevo del Dofus nuevo.
  useLayoutEffect(() => {
    drawTrail(scene.current!)
    if (turn > 0) scene.current!.removeAttribute('data-from')
  }, [turn])

  // El tamaño de la escena y las fuentes mueven las paradas; el huevo solo flota mientras se ve.
  useEffect(() => {
    const root = scene.current!
    const resized = new ResizeObserver(() => drawTrail(root))
    resized.observe(root)
    void document.fonts.ready.then(() => drawTrail(root))
    const seen = new IntersectionObserver(([entry]) =>
      root.toggleAttribute('data-live', entry!.isIntersecting),
    )
    seen.observe(root)
    return () => {
      resized.disconnect()
      seen.disconnect()
    }
  }, [])

  const count = shown.steps.steps.length
  const size = count === 1 ? 'one' : count > SHORT_LIST ? 'many' : 'few'
  // Al volver de una guía, travel-script.ts cambia el Dofus de la escena antes de que React llegue:
  // lo que toca lleva suppressHydrationWarning, y la isla lo pinta entero con useArrival.
  return (
    <section
      ref={scene}
      className={cx('dscene', turn > 0 && (before === undefined ? 'is-arrived' : 'is-moved'))}
      aria-labelledby="dofus-elegido"
      suppressHydrationWarning
      data-dofus={shown.slug}
      data-size={size}
      data-long={count >= LONG_LIST ? '' : undefined}
      style={(shown.color ? { '--egg': shown.color } : undefined) as CSSProperties | undefined}
    >
      <div className="dscene__back" aria-hidden="true">
        <div className="dscene__places">
          {before !== undefined && (
            <div key={turn - 1} className="dscene__place">
              {dofus[before]!.place && <PlaceImage place={dofus[before]!.place} />}
            </div>
          )}
          <div key={turn} className="dscene__place">
            {shown.place && <PlaceImage place={shown.place} first={turn === 0} />}
          </div>
        </div>
        <div className="dscene__shade" />
      </div>
      <svg key={`trail-${turn}`} className="dscene__trail" aria-hidden="true">
        <mask id="dofus-camino" maskUnits="userSpaceOnUse">
          <path pathLength="1" />
        </mask>
        <path mask="url(#dofus-camino)" />
      </svg>
      <div className="dscene__in">
        <div className="dscene__art" aria-hidden="true">
          <div key={turn} className="dscene__egg">
            <div className="dscene__float">
              {/* eslint-disable-next-line @next/next/no-img-element -- huevo ya convertido */}
              <img
                src={shown.place?.egg ?? shown.egg}
                width={512}
                height={512}
                alt=""
                suppressHydrationWarning
              />
            </div>
          </div>
        </div>
        <div className="dscene__txt" aria-live="polite">
          <div key={turn} className="dscene__facts">
            <h2 className="dscene__n" id="dofus-elegido" suppressHydrationWarning>
              {shown.name}
            </h2>
            <p className="dscene__d">
              <b>{shown.work}</b>
              {shown.level && <span>{shown.level}</span>}
            </p>
            {/* Con Premium, cuánto llevas (index-progress.ts). */}
            <p className="dscene__pc" />
            <div className="dscene__a">
              <a className="dscene__go" href={shown.href}>
                {s.open}
                <ArrowIcon />
              </a>
              {shown.steps.checklist && (
                <a className="dscene__check" href={shown.steps.checklist}>
                  {s.openChecklist}
                </a>
              )}
            </div>
          </div>
        </div>
        <Steps key={turn} dofus={shown} />
      </div>
      {dofus.length > 1 && <EggRow dofus={dofus} pick={pick} onPick={onPick} />}
    </section>
  )
}

/** Lo que se espera al paisaje y al huevo: con una red lenta, la escena cambia y ellos llegan luego. */
const READY_LIMIT = 500

/** El lugar y el huevo de un Dofus, ya descargados y listos para pintar. */
export async function sceneReady({ place }: Pick<SceneDofus, 'place'>): Promise<void> {
  if (!place) return
  const landscape = new Image()
  landscape.sizes = FULL_WIDTH
  landscape.srcset = place.srcSet
  const egg = new Image()
  egg.src = place.egg
  await Promise.race([
    Promise.all([landscape, egg].map((image) => image.decode().catch(() => undefined))),
    new Promise((resolve) => setTimeout(resolve, READY_LIMIT)),
  ])
}
