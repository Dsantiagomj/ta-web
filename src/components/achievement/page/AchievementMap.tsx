import type { CSSProperties } from 'react'

import { worldArt } from '@/components/home/scene-art'
import { cx } from '@/components/ui/cx'
import { Picture } from '@/components/ui/Picture'
import type { ImageAsset } from '@/components/ui/types'
import {
  MAP_EDGE,
  type AchievementMap as MapData,
  type MapPin,
  type MapView,
} from '@/lib/achievements/achievement-map'
import type { PageQuest } from '@/lib/achievements/page'
import { MAIN_WORLD } from '@/lib/guides/route'
import type { Tile } from '@/lib/guides/worlds'
import { inlineCss } from '@/lib/site/inline-css'

import sheet from './achievement-map.pcss?raw'
import { questAnchor } from './quest-anchor'

// Dentro del HTML: solo la usan los logros (docs/agents/nextjs.md, Three stylesheets per page).
const SHEET = inlineCss(sheet)

const vars = (values: Record<`--${string}`, string | number>) => values as CSSProperties
const percent = (value: number, of: number) => `${Number(((value / of) * 100).toFixed(3))}%`
const rem = (px: number) => `${Number((px / 16).toFixed(3))}rem`

/** Desde cuánto se nota que una figura no está en su sitio, en píxeles. */
const MOVED = 12
/** Cuántas figuras se levantan una a una: con más, van juntas de dos en dos o de tres en tres. */
const IN_A_ROW = 9

/** El dibujo del mundo. Sin dominio de archivos (local y pruebas), solo el de los Doce. */
function Tiles({ tiles, world, media }: { tiles: Tile[]; world: MapData['world']; media: string }) {
  if (!media) return null
  return tiles.map((tile) => (
    // eslint-disable-next-line @next/next/no-img-element -- tesela ya en su tamaño
    <img
      key={tile.file}
      className="lo__tile"
      src={`${media}/${tile.file}`}
      alt=""
      loading="lazy"
      decoding="async"
      style={vars({
        '--tx': percent(tile.x, world.width),
        '--ty': percent(tile.y, world.height),
        '--tw': percent(tile.width, world.width),
        '--th': percent(tile.height, world.height),
      })}
    />
  ))
}

/** La ruta y, al señalar una misión, por dónde pasa. */
function Legs({ map, quests }: { map: MapData; quests: PageQuest[] }) {
  const { world, center, size, legs, stops } = map
  // Solo lo que ocupan sus sitios: lo que se curve por fuera se ve igual (overflow).
  const [width, height] = [Math.max(size[0], 1), Math.max(size[1], 1)]
  const [x, y] = [center[0] - width / 2, center[1] - height / 2]
  return (
    <svg
      className="lo__legs"
      viewBox={[x, y, width, height].map(Math.round).join(' ')}
      preserveAspectRatio="none"
      style={vars({
        '--tx': percent(x, world.width),
        '--ty': percent(y, world.height),
        '--tw': percent(width, world.width),
        '--th': percent(height, world.height),
      })}
    >
      {legs.map(({ d, quest, path }) => (
        <g key={quest} data-i={quest} data-path={path} style={vars({ '--o': quest })}>
          <path className="lo__leg-edge" d={d} />
          <path className="lo__leg" d={d} />
        </g>
      ))}
      {stops.map((own, quest) => {
        if (own.length === 0) return null
        const d = own.map((at) => `M${at.join(' ')}h.01`).join('')
        return (
          <g key={quest} data-i={quest} data-path={quests[quest]?.path}>
            <path className="lo__stop-edge" d={d} />
            <path className="lo__stop" d={d} />
          </g>
        )
      })}
    </svg>
  )
}

/** Dónde está de verdad y cuánto se aparta su figura en cada ventana. */
const placeVars = ({ at, away }: MapPin, world: MapData['world'], order: number) =>
  vars({
    '--x': percent(at[0], world.width),
    '--y': percent(at[1], world.height),
    '--o': order,
    ...Object.fromEntries(
      away.flatMap(([dx, dy], frame) => [
        [`--dx${frame}`, rem(dx)],
        [`--dy${frame}`, rem(dy)],
      ]),
    ),
  })

/** La vía de todas sus misiones: con ella, la figura sale solo si la eliges. */
function pathOf(pin: MapPin, quests: PageQuest[]): number | undefined {
  const [first, ...rest] = pin.quests.map((index) => quests[index]?.path)
  return rest.every((path) => path === first) ? first : undefined
}

/** Quien espera en un sitio, con los números de sus misiones: cada uno lleva a la suya. */
function Pin({
  pin,
  k,
  order,
  world,
  quests,
}: {
  pin: MapPin
  k: number
  order: number
  world: MapData['world']
  quests: PageQuest[]
}) {
  const { look, name, image } = pin
  const [first] = pin.quests
  const face = image && look !== 'dot' && (
    <Picture image={image} alt="" sizes={look === 'place' ? '5rem' : '8rem'} />
  )
  return (
    <div
      className={cx('lo-pin', `lo-pin--${look}`)}
      data-k={k}
      data-quests={pin.quests.join(' ') || undefined}
      data-path={pathOf(pin, quests)}
      style={placeVars(pin, world, order)}
    >
      <div className="lo-pin__at">
        {first !== undefined ? (
          <a className="lo-pin__f" href={`#${questAnchor(first)}`} tabIndex={-1}>
            {face}
          </a>
        ) : (
          <span className="lo-pin__f">{face}</span>
        )}
        <div className="lo-pin__e">
          {pin.runs.length > 0 && (
            <span className="lo-pin__d">
              {pin.runs.map(([from, to]) => {
                const { position, path } = quests[from]!
                return (
                  <a
                    key={from}
                    className="lo-pin__n"
                    href={`#${questAnchor(from)}`}
                    tabIndex={-1}
                    // Un tramo no es de una sola misión: se enciende con cualquiera de las suyas.
                    data-i={from === to ? from : undefined}
                    data-run={from === to ? undefined : `${from} ${to}`}
                    data-path={path}
                  >
                    {from === to ? position : `${position}-${quests[to]!.position}`}
                  </a>
                )
              })}
            </span>
          )}
          <span className="lo-pin__name">{name}</span>
        </div>
      </div>
    </div>
  )
}

/**
 * Al abrir una guía desde su fila, quien la da viaja del mapa a su cabecera (quest-end.pcss). Solo
 * las personas: un jefe o un paisaje no son quien espera allí.
 */
function travelSheet({ pins }: MapData): string {
  const sole = pins.findIndex((pin) => pin.look === 'giver')
  const image = (k: number) => `.lo-pin[data-k="${k}"] .lo-pin__f img`
  const name = '{view-transition-name:quest-giver}'
  const page = 'html:active-view-transition-type(pagina) .lo:has('
  if (sole >= 0) return `${page}.lo-quest h3 a:focus) ${image(sole)}${name}`
  return pins
    .flatMap(({ look, quests }, k) =>
      look === 'npc'
        ? quests.map((i) => `${page}.lo-quest[data-i="${i}"] h3 a:focus) ${image(k)}${name}`)
        : [],
    )
    .join('')
}

/**
 * Lo que une cada fila con su sitio al señalarla, en los dos sentidos, solo con CSS: las reglas
 * dependen de cuántas misiones tiene el logro.
 */
function hoverSheet(pins: MapPin[]): string {
  const rules = pins.flatMap(({ quests }, k) =>
    quests.map((i) => {
      const pin = `.lo-pin[data-k="${k}"]`
      const run = `${pin} .lo-pin__n:not([data-i])`
      const on = `.lo-quest[data-i="${i}"]:hover,.lo-quest[data-i="${i}"]:focus-within,.lo-pin__n[data-i="${i}"]:hover,${pin} .lo-pin__f:hover,${run}:hover`
      return (
        `.lo:has(${on}){` +
        `${pin}{--lift:1.2;--z:3;--name:block;--dim:1}` +
        `.lo-pin__n[data-i="${i}"],${run}{--n-bg:#fff;--n-ink:rgb(var(--night))}` +
        `.lo__legs [data-i="${i}"]{--leg:var(--gold);--stop:1}` +
        `.lo-quest[data-i="${i}"]{--row:var(--color-raised)}}`
      )
    }),
  )
  return `@media (hover:hover) and (pointer:fine){${rules.join('')}}`
}

/** Lo que encuadra el CSS, con los nombres de achievement-map.pcss. */
const viewVars = ({ center, size, scale }: MapView): Record<`--${string}`, number> => ({
  '--cx': center[0],
  '--cy': center[1],
  '--bw': Math.max(size[0], 1),
  '--bh': Math.max(size[1], 1),
  ...Object.fromEntries(scale.map((k, frame) => [`--k${frame}`, Number(k.toFixed(3))])),
})

/** Al elegir una vía, el mapa va a donde está: su encuadre manda sobre el de la primera. */
function viewSheet({ views = [] }: MapData): string {
  return views
    .map((view, path) => {
      const rules = Object.entries(viewVars(view)).map(([name, value]) => `${name}:${value}`)
      const chosen = path && `.lo:has([data-seg='via'] [value='${path}']:checked) `
      return `${chosen || ''}.lo__world{${rules.join(';')}}`
    })
    .join('')
}

/**
 * Un logro en el mapa del juego (docs/agents/design/achievements-dofus.md, Achievement map): quién
 * espera en cada sitio, con los números de sus misiones, y la ruta de una a otra. El encuadre lo
 * hace el CSS con el tamaño de la ventana, sin JavaScript. Decorativo: todo lo que dice está en la
 * lista de misiones. Sin mapa, el paisaje de su zona; en la esquina, el Dofus que te llevas.
 */
export function AchievementMap({
  slug,
  map,
  quests,
  media,
  scene,
  egg,
}: {
  slug: string
  map: MapData | null
  /** Las misiones en el orden de PageQuest.index. */
  quests: PageQuest[]
  media: string
  scene?: ImageAsset | null
  egg?: string
}) {
  if (!map && !scene) return null
  const main = map?.world.id === MAIN_WORLD
  // De atrás hacia delante: el que está más al sur tapa al de detrás.
  const standing = map
    ? map.pins.map((pin, k) => ({ pin, k })).sort((a, b) => a.pin.at[1] - b.pin.at[1])
    : []
  const together = Math.max(1, Math.ceil(standing.length / IN_A_ROW))
  const orderOf = (k: number) => Math.floor(k / together)
  return (
    <div className="lo__map" aria-hidden="true">
      <style href="achievement-map" precedence="medium">
        {SHEET}
      </style>
      {!map && scene && (
        <div className="lo__scene">
          <Picture image={scene} alt="" priority sizes="(min-width: 64rem) 65vw, 100vw" />
        </div>
      )}
      {map && (
        <div className="lo__cam">
          <style href={`logro-${slug}`} precedence="medium">
            {hoverSheet(map.pins) + travelSheet(map) + viewSheet(map)}
          </style>
          <div
            className="lo__world"
            data-views={map.views && ''}
            style={vars({
              '--ww': map.world.width,
              '--wh': map.world.height,
              '--edge': main ? MAP_EDGE : 0,
              '--cell': map.world.cell.width,
              ...(!map.views && viewVars(map)),
            })}
          >
            {main && (
              // eslint-disable-next-line @next/next/no-img-element -- AVIF del repo, en dos anchos
              <img
                className="lo__base"
                src={worldArt.src}
                srcSet={worldArt.srcSet}
                // Es lo más grande que se pinta (LCP): en el móvil, siempre el de 1200. También con
                // teselas de cerca, que lo tapan.
                sizes={
                  map.near.length > 0 && media
                    ? '1px'
                    : '(min-width: 64rem) 120vw, (min-width: 40rem) 100vw, 60vw'
                }
                width={worldArt.width}
                height={worldArt.height}
                alt=""
                fetchPriority="high"
              />
            )}
            <Tiles tiles={map.far} world={map.world} media={media} />
            <Tiles tiles={map.near} world={map.world} media={media} />
            <Legs map={map} quests={quests} />
            {standing
              .filter(({ pin }) => pin.away.some((by) => Math.hypot(...by) > MOVED))
              .map(({ pin, k }) => (
                <i
                  key={k}
                  className="lo__line-to"
                  data-path={pathOf(pin, quests)}
                  style={placeVars(pin, map.world, orderOf(k))}
                />
              ))}
            {standing.map(({ pin, k }) => (
              <Pin key={k} pin={pin} k={k} order={orderOf(k)} world={map.world} quests={quests} />
            ))}
          </div>
        </div>
      )}
      {egg && (
        // eslint-disable-next-line @next/next/no-img-element -- AVIF del repo, en un tamaño
        <img className="lo__egg" src={egg} width={512} height={512} alt="" decoding="async" />
      )}
    </div>
  )
}
