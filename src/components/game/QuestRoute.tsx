import type { CSSProperties, ReactNode } from 'react'

import { srcSetValue } from '@/components/ui/srcset'
import type { ImageAsset } from '@/components/ui/types'
import { formatCoordinates } from '@/lib/guides/coordinates'
import {
  type PlacedStop,
  type RouteCamera,
  type RouteMap,
  type RouteView,
  stepTimeline,
} from '@/lib/guides/route-view'
import type { Box, Tile } from '@/lib/guides/worlds'

import { inlineCss } from '@/lib/site/inline-css'

import './game.css'
import { CoordinatesChip } from './Coordinates'
import { TORRE_AVATAR } from './game-icons'
import sheet from './quest-route.pcss?raw'
import { gameStrings } from './strings'

const s = gameStrings.route

// Dentro del HTML y no en game.css: solo la usan las guías con ruta, y como hoja sería la cuarta.
const SHEET = inlineCss(sheet)

const vars = (values: Record<`--${string}`, string | number>) => values as CSSProperties
const px = (value: number) => Math.round(value)
const percent = (value: number, of: number) => `${Number(((value / of) * 100).toFixed(2))}%`

/**
 * El dibujo del mundo, en teselas. Cada una se pide cuando la cámara llega a ella. Sin dominio de
 * archivos (local y pruebas) no hay dibujos que pedir: queda la ruta sobre un color.
 */
function Tiles({ tiles, media, box }: { tiles: Tile[]; media: string; box?: Box }) {
  if (!media) return null
  return tiles.map((tile) => (
    // eslint-disable-next-line @next/next/no-img-element -- tesela ya en su tamaño
    <img
      key={tile.file}
      className="qroute__tile"
      src={`${media}/${tile.file}`}
      alt=""
      loading="lazy"
      decoding="async"
      style={vars(
        box
          ? {
              '--tile-x': percent(tile.x - box.x, box.width),
              '--tile-y': percent(tile.y - box.y, box.height),
              '--tile-w': percent(tile.width, box.width),
              '--tile-h': percent(tile.height, box.height),
            }
          : {
              '--tile-x': `${px(tile.x)}px`,
              '--tile-y': `${px(tile.y)}px`,
              '--tile-w': `${px(tile.width)}px`,
              '--tile-h': `${px(tile.height)}px`,
            },
      )}
    />
  ))
}

/** Una visita a un mundo: el mapa se mueve debajo y tú te quedas en el sitio. */
function Camera({ camera, media }: { camera: RouteCamera; media: string }) {
  const { id, world, first, opens, far, near, thread, pins } = camera
  return (
    <>
      <div className="qroute__cam" id={id} data-portal={first ? undefined : ''} aria-hidden="true">
        <div className="qroute__layer">
          <Tiles tiles={far} media={media} />
          <Tiles tiles={near} media={media} />
          <svg className="qroute__line" width="1" height="1">
            <path className="qroute__shade" d={thread} />
            <path className="qroute__thread" d={thread} />
            <path className="qroute__done" pathLength="1" d={thread} />
          </svg>
          {pins.map(({ anchor, at, stop }) => (
            <a
              key={anchor}
              className="qroute__pin"
              tabIndex={-1}
              href={`#${anchor}`}
              aria-label={s.goTo(stop.npc ?? stop.place, formatCoordinates(stop))}
              style={vars({ '--tile-x': `${px(at.x)}px`, '--tile-y': `${px(at.y)}px` })}
            />
          ))}
        </div>
        {world.id !== 1 && <b className="qroute__world">{world.name}</b>}
      </div>
      {!first && (
        <i
          className="qroute__ring"
          aria-hidden="true"
          style={vars({ '--route-in': stepTimeline(opens.anchor) })}
        />
      )}
    </>
  )
}

function Picture({ image, sizes }: { image: ImageAsset; sizes: string }) {
  const avif = srcSetValue(image.avifSrcSet)
  const webp = srcSetValue(image.srcSet)
  return (
    <picture>
      {(avif || image.avif) && (
        <source type="image/avif" srcSet={avif ?? image.avif} sizes={avif && sizes} />
      )}
      <img
        src={image.src}
        srcSet={webp}
        sizes={webp && sizes}
        width={image.width}
        height={image.height}
        alt=""
        loading="lazy"
        decoding="async"
      />
    </picture>
  )
}

/**
 * Quién o qué te espera en la parada: el personaje o, si no hay a quién enseñar, el sitio. Entra
 * con el paso que lleva a ella y sale con el que lleva a la siguiente.
 */
function Stop({ stop, first, next }: { stop: PlacedStop; first: boolean; next?: PlacedStop }) {
  const title = stop.npc ?? stop.place
  return (
    <div
      className="qroute__stop"
      // Sobre el paisaje, la letra es clara en los dos modos.
      {...(stop.scene && { 'data-scene': '', 'data-theme': 'amakna', 'data-mode': 'dark' })}
      data-first={first ? '' : undefined}
      data-last={next ? undefined : ''}
      style={vars({
        '--route-in': first ? 'none' : stepTimeline(stop.anchor),
        '--route-out': next ? stepTimeline(next.anchor) : 'none',
      })}
    >
      {stop.scene && (
        <span className="qroute__scene">
          <Picture image={stop.scene} sizes="27rem" />
        </span>
      )}
      <p className="qroute__who">
        {title && <b>{title}</b>}
        {stop.npc && stop.place && <span>{stop.place}</span>}
        <CoordinatesChip x={stop.x} y={stop.y} />
      </p>
      {stop.image && (
        <span className="qroute__npc" aria-hidden="true">
          <Picture image={stop.image} sizes="12rem" />
        </span>
      )}
    </div>
  )
}

/** Un mundo entero con su parte de la ruta. */
function WholeMap({ map, media, still }: { map: RouteMap; media: string; still: boolean }) {
  const text = still ? s.sites : s
  const { world, box, fill, tiles, thread, points, labels } = map
  const place = (at: { x: number; y: number }) => ({
    '--tile-x': percent(at.x - box.x, box.width),
    '--tile-y': percent(at.y - box.y, box.height),
  })
  // El mundo entero, a sangre: se recorta por donde la parada siga a la vista.
  const only = fill ? points[0]! : undefined
  return (
    <div
      className="qroute__map"
      role="img"
      aria-label={world.id === 1 ? text.map : text.mapOf(world.name)}
      data-world={world.id === 1 ? undefined : ''}
      data-fill={fill ? '' : undefined}
      data-low={only && only.y > box.height * 0.6 ? '' : undefined}
      style={vars({
        '--map-w': px(box.width),
        '--map-h': px(box.height),
        ...(only && {
          '--only-x': Number((only.x / box.width).toFixed(3)),
          '--only-y': Number((only.y / box.height).toFixed(3)),
        }),
      })}
    >
      <div className="qroute__sheet">
        <Tiles tiles={tiles} media={media} box={box} />
        {thread && (
          <svg
            className="qroute__line"
            viewBox={[box.x, box.y, box.width, box.height].map(px).join(' ')}
            preserveAspectRatio="none"
          >
            <path className="qroute__shade" d={thread} />
            <path className="qroute__thread" d={thread} />
          </svg>
        )}
        {points.map((at) => (
          <i key={`${at.x},${at.y}`} className="qroute__dot" style={vars(place(at))} />
        ))}
        {labels.map(({ text, at, side, above }) => (
          <span
            key={text}
            className="qroute__label"
            data-side={side}
            data-above={above ? '' : undefined}
            style={vars(place(at))}
          >
            {text}
          </span>
        ))}
      </div>
      {world.id !== 1 && <b className="qroute__world">{world.name}</b>}
    </div>
  )
}

/**
 * El cuerpo de una guía con la ruta de su misión al lado (DESIGN.md, Quest route): el mapa del
 * mundo del juego, con la cámara en la parada del paso que se está leyendo. Solo CSS: el movimiento
 * va atado a cada paso (routeView), y quien no lo tiene o no lo quiere ve la ruta entera, quieta.
 * En el móvil, la ruta entera va detrás del primer paso. Si un paso nombra varios sitios no hay viaje
 * (`still`): solo el mapa con todos, quieto. `media`: el dominio de los dibujos.
 */
export function QuestRoute({
  route,
  media,
  children,
}: {
  route: RouteView
  media: string
  /** La entrada, los pasos y el cierre de la guía. */
  children: ReactNode
}) {
  const { id, still, stops, cameras, maps, css } = route
  const toggle = `${id}-entera`
  const [first, ...others] = maps
  return (
    <div className="quest__body" id={id}>
      <style href="quest-route" precedence="medium">
        {SHEET}
      </style>
      {css && <style>{css}</style>}
      <div className="quest__read">{children}</div>
      <aside
        className="qroute"
        aria-label={still ? s.sites.title : s.title}
        data-still={still ? '' : undefined}
      >
        <div className="qroute__frame">
          {!still && (
            <>
              {/* Dentro del marco, que siempre está a la vista: al enfocarla, la página no se mueve. */}
              <input type="checkbox" id={toggle} className="qroute__toggle sr-only" />
              {cameras.map((camera) => (
                <Camera key={camera.id} camera={camera} media={media} />
              ))}
              <span className="qroute__you" aria-hidden="true">
                {/* eslint-disable-next-line @next/next/no-img-element -- archivo estático ya en WebP */}
                <img
                  src={TORRE_AVATAR.src}
                  width={TORRE_AVATAR.size}
                  height={TORRE_AVATAR.size}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              </span>
              <div className="qroute__stops">
                {stops.map((stop, index) => (
                  <Stop key={stop.anchor} stop={stop} first={index === 0} next={stops[index + 1]} />
                ))}
              </div>
            </>
          )}
          <div className="qroute__whole">
            <WholeMap map={first!} media={media} still={still} />
            {others.length > 0 && (
              <div className="qroute__others" data-n={Math.min(others.length, 4)}>
                {others.map((map) => (
                  <WholeMap key={map.world.id} map={map} media={media} still={still} />
                ))}
              </div>
            )}
          </div>
          {!still && (
            <label className="qroute__switch" htmlFor={toggle}>
              <span className="qroute__see">{s.seeWhole}</span>
              <span className="qroute__follow">{s.follow}</span>
            </label>
          )}
        </div>
      </aside>
    </div>
  )
}
