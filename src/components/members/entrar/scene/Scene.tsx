'use client'

import { useLayoutEffect, useRef, type ReactNode } from 'react'

import { StaticImg } from '@/components/site/StaticImg'

import { entrarStrings } from '../entrar-strings'
import {
  ARRIVAL_ART,
  LETTER,
  PATRONS,
  SCENE_ART,
  TORRENTE,
  type FigureArt,
  type PlaceArt,
} from './scene-art'
import type { ArrivalName, SceneName } from './scene-state'

const s = entrarStrings.scene

/** Lo que mide el sitio en pantalla: en el teléfono es una franja y basta el archivo pequeño. */
const SIZES = '(min-width: 64rem) 120vw, 18rem'

function Place({ art }: { art: PlaceArt }) {
  return <StaticImg className="en-map" {...art} sizes={SIZES} />
}

/** Ciñe el bocadillo a lo que ocupa su texto ya partido en líneas; el CSS no sabe hacerlo. */
function fit(voice: HTMLElement) {
  voice.style.removeProperty('--fit')
  const text = document.createRange()
  text.selectNodeContents(voice)
  // Mientras entra, el bocadillo va encogido: se mide sin esa escala.
  const scale = voice.getBoundingClientRect().width / voice.offsetWidth || 1
  const { paddingLeft, paddingRight } = getComputedStyle(voice)
  const width =
    text.getBoundingClientRect().width / scale + parseFloat(paddingLeft) + parseFloat(paddingRight)
  if (width > 0) voice.style.setProperty('--fit', `${Math.ceil(width) + 1}px`)
}

function Voice({ line }: { line: string }) {
  const ref = useRef<HTMLParagraphElement>(null)
  // Sincroniza con la maquetación del navegador: el ancho de la ventana y la letra cuando llega.
  useLayoutEffect(() => {
    const again = () => ref.current && fit(ref.current)
    again()
    window.addEventListener('resize', again)
    document.fonts?.addEventListener('loadingdone', again)
    return () => {
      window.removeEventListener('resize', again)
      document.fonts?.removeEventListener('loadingdone', again)
    }
  }, [])
  return (
    <p ref={ref} className="en-voice">
      {line}
    </p>
  )
}

/** Quien espera en un sitio y lo que dice; con `back`, sus dos lados. */
function Figure({
  name,
  line,
  className = '',
  children,
}: {
  name: string
  line: string | null
  className?: string
  children: ReactNode
}) {
  return (
    <div className={`en-fig en-fig--${name} ${className}`}>
      {/* Con `key`, cada frase nueva entra con su movimiento. */}
      {line ? <Voice key={line} line={line} /> : null}
      <span className="en-body">{children}</span>
    </div>
  )
}

function Sides({ art }: { art: FigureArt }) {
  const { src, back, width, height } = art
  return (
    <>
      <StaticImg className="en-front" src={src} width={width} height={height} />
      {back ? <StaticImg className="en-back" src={back} width={width} height={height} /> : null}
    </>
  )
}

const LIGHTS = [1, 2, 3]

interface SceneProps {
  name: SceneName
  line: string | null
  away?: boolean
  shakes?: number
  lit?: number
  trips?: number
  passing?: boolean
  /** Entra en diagonal sobre el sitio de antes. */
  arriving?: boolean
  onSettled?: () => void
}

/** Un sitio del juego con quien espera en él. */
export function Scene({
  name,
  line,
  away = false,
  shakes = 0,
  lit = 0,
  trips = 0,
  passing = false,
  arriving = false,
  onSettled,
}: SceneProps) {
  const { place, figure } = SCENE_ART[name]
  const classes = ['en-scene', `en-scene--${name}`]
  if (arriving) classes.push('en-scene--in')
  if (passing) classes.push('en-scene--pass')
  if (away) classes.push('en-scene--away')
  // Dos animaciones iguales que se turnan: la misma no volvería a empezar.
  if (shakes) classes.push(shakes % 2 ? 'en-scene--no' : 'en-scene--no-again')
  return (
    <div
      className={classes.join(' ')}
      onAnimationEnd={(event) => {
        if (arriving && event.target === event.currentTarget) onSettled?.()
      }}
    >
      <div className="en-world">
        <Place art={place} />
        <i className="en-night" />
        {name === 'gate' ? <i className="en-lamp" /> : null}
        {name === 'mailbox' ? <i className="en-glow" /> : null}
        {name === 'temple' ? (
          <>
            {LIGHTS.map((light) => (
              <i
                key={light}
                className={`en-light en-light--${light}${light <= lit ? ' en-light--on' : ''}`}
              />
            ))}
            <i className={lit === LIGHTS.length ? 'en-door en-door--on' : 'en-door'} />
          </>
        ) : null}
        {/* Con otra `key`, el tofu vuelve a venir con la carta desde el principio. */}
        {name === 'mailbox' ? (
          <StaticImg
            key={`carta-${trips}`}
            className="en-letter"
            src={LETTER}
            width={128}
            height={128}
          />
        ) : null}
        <Figure key={trips} name={name} line={line}>
          <Sides art={figure} />
        </Figure>
      </div>
    </div>
  )
}

/** El otro lado: a dónde se pasa al entrar. Se pide antes y solo se ve al pasar. */
export function Arrival({ name, passing }: { name: ArrivalName; passing: boolean }) {
  const { place, figure } = ARRIVAL_ART[name]
  return (
    <div className={`en-scene en-scene--${name} ${passing ? 'en-arrival--on' : 'en-arrival'}`}>
      <div className="en-world">
        <Place art={place} />
        {figure
          ? null
          : PATRONS.map((patron, i) => (
              <StaticImg key={patron.src} className={`en-patron en-patron--${i + 1}`} {...patron} />
            ))}
        <Figure name={name} line={passing ? s.arrive[name] : null}>
          {figure ? (
            <Sides art={figure} />
          ) : (
            <picture>
              <source media="(prefers-reduced-motion: reduce)" srcSet={TORRENTE.still} />
              <StaticImg
                className="en-front"
                src={TORRENTE.src}
                width={TORRENTE.width}
                height={TORRENTE.height}
              />
            </picture>
          )}
        </Figure>
      </div>
    </div>
  )
}
