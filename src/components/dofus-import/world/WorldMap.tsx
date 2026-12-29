'use client'

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'

import { CharacterFigure } from '@/components/members/personaje/CharacterEditor'
import { StaticImg } from '@/components/site/StaticImg'
import type { Catalog } from '@/lib/dofus-import/catalog'
import { counts, type Capture } from '@/lib/dofus-import/client/captures'
import type { Gender } from '@/lib/members/breeds'

import { importStrings } from '../import-strings'
import { createFog, NIGHT, type Fog } from './fog'
import {
  closeUp,
  landing,
  lightOf,
  placeMarks,
  zoneOfRead,
  type MapSize,
  type ZoneState,
} from './map-view'
import { WORLD, type Zone } from './zones'

const s = importStrings.map

export type Phase = 'start' | 'reading' | 'review' | 'done'

/**
 * El mapamundi del juego, de noche, que se enciende con lo que se lee (DESIGN.md, Dofus import).
 * Delante, quien juega. La cámara mira a `aim`, o al mapa entero sin ella. Sin `captures` (sin
 * Premium), el mundo dormido y nada que soltar.
 */
export function WorldMap({
  phase,
  states,
  aim,
  player,
  captures,
  catalog,
  dropping = false,
  inside = false,
  onOpen,
}: {
  phase: Phase
  states: readonly ZoneState[]
  aim: Zone | null
  player: { breedId: number | null; gender: Gender | null }
  captures?: readonly Capture[]
  catalog?: Catalog
  dropping?: boolean
  /** Una zona abierta delante del mapa. */
  inside?: boolean
  onOpen?: (zone: Zone) => void
}) {
  const frame = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const fog = useRef<Fog | null>(null)
  const { size, named } = useMapSize(frame)
  const lights = useMemo(
    () => new Map(states.map((state) => [state.zone.id, lightOf(state)])),
    [states],
  )
  const night = dropping ? NIGHT.open : phase === 'start' ? NIGHT.awake : NIGHT.deep

  // El lienzo se pinta a mano: React solo le dice qué luz hay.
  useEffect(() => {
    fog.current ??= createFog(canvas.current!)
    fog.current.light(lights, { night, outlined: phase === 'start' })
  }, [lights, night, phase])
  useEffect(() => {
    if (phase === 'start') fog.current?.tour()
    if (phase === 'done') fog.current?.wave(lights)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- el paseo de la luz es del cambio de fase
  }, [phase])
  // Al salir de la página, el lienzo deja de pintarse.
  useEffect(
    () => () => {
      fog.current?.stop()
      fog.current = null
    },
    [],
  )

  const reading = phase === 'reading'
  const camera = aim && {
    '--z': closeUp(aim),
    '--fx': aim.x / WORLD.width,
    '--fy': aim.y / WORLD.height,
  }
  return (
    <div
      ref={frame}
      className="imp-map"
      data-phase={phase}
      data-dropping={dropping ? '' : undefined}
      data-inside={inside ? '' : undefined}
    >
      {/* El mapa es más grande que su ventana, y la cámara se mueve por él. */}
      <div className="imp-map__world" style={camera as CSSProperties} data-layout-lint-ignore="">
        <StaticImg
          src="/img/inicio/mundo-1200.avif"
          srcSet="/img/inicio/mundo-1200.avif 1200w, /img/inicio/mundo-2400.avif 2400w"
          sizes="(min-width: 64rem) 66vw, 100vw"
          width={1200}
          height={1160}
          fetchPriority="high"
        />
        <canvas ref={canvas} aria-hidden="true" />
        {onOpen && phase !== 'start' && phase !== 'done' && (
          // Mientras se lee, la cámara va de zona en zona: las marcas no se tocan.
          <div className="imp-map__marks" inert={reading}>
            {placeMarks(states, size, named).map((mark) => (
              <button
                key={mark.zone.id}
                type="button"
                className="imp-mark"
                data-state={mark.complete ? 'full' : mark.have === 0 ? 'none' : undefined}
                aria-label={s.mark(mark.zone.name, mark.have, mark.total)}
                style={{ '--x': `${mark.left}%`, '--y': `${mark.top}%` } as CSSProperties}
                onClick={() => onOpen(mark.zone)}
              >
                <span className="imp-mark__in">
                  {named && <b>{mark.zone.name}</b>}
                  <span>
                    {mark.complete && <TickIcon />}
                    {mark.have < mark.total ? s.of(mark.have, mark.total) : mark.have}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="imp-map__player" aria-hidden="true">
        <CharacterFigure breedId={player.breedId} gender={player.gender} />
      </div>
      {captures && catalog && <Photos captures={captures} catalog={catalog} size={size} />}
      {captures && (phase === 'start' || dropping) && (
        <p className="imp-map__drop" aria-hidden="true">
          {dropping ? importStrings.upload.dropNow : importStrings.upload.drop}
        </p>
      )}
    </div>
  )
}

const TickIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="m5 12.5 4.5 4.5L19 7.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

/** Las que se están leyendo, delante del mapa; al acabar, cada una cae en su zona o se descarta. */
function Photos({
  captures,
  catalog,
  size,
}: {
  captures: readonly Capture[]
  catalog: Catalog
  size: MapSize
}) {
  const [gone, setGone] = useState<ReadonlySet<number>>(new Set())
  const flying = captures.filter(
    ({ id, state }) => state === 'reading' || (state !== 'queued' && !gone.has(id)),
  )
  const keep = (id: number, on: boolean) =>
    setGone((now) => {
      const next = new Set(now)
      if (on) next.delete(id)
      else next.add(id)
      return next
    })
  return (
    // Con dos lectores hay dos a la vez, una sobre otra como en una mesa.
    <div className="imp-map__photos" aria-hidden="true" data-layout-lint-ignore="">
      {flying.map((capture) => {
        const good = counts(capture)
        const to = landing(size, good ? zoneOfRead(capture.read, catalog) : null)
        return (
          <div
            key={capture.id}
            className="imp-photo"
            data-end={capture.state === 'reading' ? undefined : good ? 'good' : 'bad'}
            style={{ '--to-x': `${to.x}px`, '--to-y': `${to.y}px` } as CSSProperties}
            onAnimationEnd={(event) => {
              if (event.target !== event.currentTarget) return
              // Reintentada, vuelve a llegar: ya no está fuera.
              keep(capture.id, capture.state === 'reading')
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- una imagen del propio jugador, en un blob */}
            <img src={capture.url} alt="" />
            <i />
          </div>
        )
      })}
    </div>
  )
}

const NO_SIZE: MapSize = { width: 0, height: 0, slant: 0, shift: 0 }

/** El hueco del mapa, medido: de él salen las marcas que caben y a dónde vuela cada captura. */
function useMapSize(frame: React.RefObject<HTMLDivElement | null>) {
  const [measured, setMeasured] = useState({ size: NO_SIZE, named: false })
  // El tamaño lo decide el CSS con la ventana: se lee del navegador.
  useEffect(() => {
    const element = frame.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
      const beside = matchMedia('(min-width: 64rem)').matches
      setMeasured({
        size: {
          width: element.offsetWidth,
          height: element.offsetHeight,
          // Los de dofus-import.css: `--slant` y `--shift`.
          slant: beside ? 7 * rem : 0,
          shift: beside ? 5.5 * rem : 0,
        },
        named: matchMedia('(min-width: 48rem)').matches,
      })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [frame])
  return measured
}
