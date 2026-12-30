import { srcSetValue } from '@/components/ui/srcset'
import { MetaParts } from '@/components/ui/MetaParts'
import { UpdatedDate } from '@/components/ui/UpdatedDate'
import type { ReactNode } from 'react'

import type { ImageAsset } from '@/components/ui/types'
import type { QuestHeaderData } from '@/lib/guides/page'

import { CoordinatesChip } from './Coordinates'
import './game.css'
import { QuestDoneTag, QuestMarkTop } from './QuestDone'
import { QuestFacts } from './QuestFacts'
import { gameStrings } from './strings'

const s = gameStrings.header

type GiverData = NonNullable<QuestHeaderData['giver']>

/** Quien da la misión, a la derecha del título. Decorativo: su nombre va en «Empieza con». */
function Giver({ image }: { image: ImageAsset }) {
  const avif = srcSetValue(image.avifSrcSet) ?? image.avif
  return (
    <figure className="giver" aria-hidden="true">
      <picture>
        {avif && <source type="image/avif" srcSet={avif} />}
        <img
          src={image.src}
          srcSet={srcSetValue(image.srcSet)}
          width={image.width}
          height={image.height}
          alt=""
          decoding="async"
        />
      </picture>
    </figure>
  )
}

/** «Empieza con **Hupe Esse** [7,-19]», bajo el subtítulo: el render va solo. */
function Start({ giver }: { giver: GiverData }) {
  return (
    <p className="qhead__start">
      {s.giver}
      <strong className="giver__name">{giver.name}</strong>
      {giver.coordinates && (
        <>
          {' '}
          <span className="giver__pin">
            <CoordinatesChip {...giver.coordinates} />
          </span>
        </>
      )}
    </p>
  )
}

/**
 * El subtítulo: «Misión de Astrub - Nivel 20 - Misión 2 de 3» y, si la misión se repite,
 * «Diaria» o «Semanal», que sale de los datos del juego. El logro va en las migas. En
 * el móvil se parte entre sus partes, nunca con el guion al empezar la línea (MetaParts).
 */
function QuestSubtitle({ meta }: { meta: QuestHeaderData['meta'] }) {
  const parts: string[] = []
  if (meta.zone) parts.push(s.zone(meta.zone))
  if (meta.level) parts.push(s.level(meta.level))
  if (meta.achievement) parts.push(s.achievement(meta.achievement.position, meta.achievement.total))
  if (parts.length === 0 && !meta.repeats) return null
  return (
    <p className="qhead__meta">
      <MetaParts parts={parts} separator={s.separator} />
      {meta.repeats && (
        <>
          {' '}
          <span className="qhead__repeat">{s.repeats[meta.repeats]}</span>
        </>
      )}
    </p>
  )
}

/**
 * La cabecera de la guía (DESIGN.md, Quest header): el título, el subtítulo con la fecha,
 * «Empieza con» el PNJ y sus coordenadas, a la derecha su render, la fila de botones y las tres
 * partes con los iconos del juego en sus huecos. Lo que falta no se pinta: sin render no hay
 * columna del PNJ (su nombre va igual en «Empieza con»),
 * sin datos no hay columna. Compacta (el modo compacto, DESIGN.md, Compact mode), sin el render
 * ni la fecha.
 */
export function QuestHeader({
  title,
  data,
  updated,
  save,
  overlay,
  board,
  headingLevel = 1,
  views,
  compact = false,
  questId,
  shared,
}: {
  title: string
  data: QuestHeaderData
  /** La fecha en que Torre cambió la guía: «Actualizado el …» junto al subtítulo. */
  updated?: string | null
  /**
   * La guía que se puede guardar (PREM-14): un hueco vacío en la fila de botones donde el de la
   * cuenta pinta «Guardar». La página es igual para todos; quien no tiene cuenta no ve nada.
   */
  save?: { id: number }
  /**
   * «Encima del juego» (PREM-5): otro hueco vacío en esa fila, para la guía completa. Lo llena el
   * botón de la cuenta solo con Premium y en el ordenador; nadie más baja nada.
   */
  overlay?: { slug: string }
  /**
   * «Buscar gente» (C1): el tercer hueco vacío de esa fila. Lo llena el botón de la cuenta con el
   * tablero encendido; nadie más baja nada.
   */
  board?: { slug: string }
  headingLevel?: 1 | 2
  /** Lo que va bajo «Empieza con»: en /compacto, el selector de vista (GuideViewSwitch) y «Encima del juego». */
  views?: ReactNode
  compact?: boolean
  /** La misión de DofusDB: con ella, «Marcar como hecha» entre los botones (QUEST-1). */
  questId?: number | null
  /** Todas las que explica la guía, si el juego pide varias juntas. */
  shared?: readonly number[]
}) {
  const Heading = `h${headingLevel}` as const
  const { meta, giver, prerequisites, needs, rewards } = data
  // A la derecha del título, el PNJ mira al texto; quien solo tiene un render, ese.
  const render = compact ? undefined : (giver?.left ?? giver?.right)

  return (
    <header
      className={compact ? 'qhead qhead--compact' : 'qhead qhead--guide'}
      data-giver={render ? '' : undefined}
    >
      <Heading className="qhead__title">{title}</Heading>
      {compact ? (
        <QuestSubtitle meta={meta} />
      ) : (
        <div className="qhead__line">
          <QuestSubtitle meta={meta} />
          <UpdatedDate value={updated} />
        </div>
      )}
      {!compact && questId != null && <QuestDoneTag />}
      {giver && <Start giver={giver} />}
      {render && <Giver image={render} />}
      {!compact && save && (
        <div className="qhead__acts">
          {overlay && <span className="qhead__save" data-overlay-guide={overlay.slug} />}
          <span className="qhead__save" data-save-guide={save.id} />
          {board && <span className="qhead__save" data-board-guide={board.slug} />}
          {questId != null && <QuestMarkTop id={questId} shared={shared} />}
        </div>
      )}
      {views}
      <QuestFacts facts={{ prerequisites, needs, rewards }} headingLevel={headingLevel} />
    </header>
  )
}
