import { RichText } from '@payloadcms/richtext-lexical/react'
import type { CSSProperties } from 'react'

import { pageSection } from '@/components/site/nav'
import { Card, CardFoil } from '@/components/ui/Card'
import { MetaParts } from '@/components/ui/MetaParts'
import { Picture } from '@/components/ui/Picture'
import { cx } from '@/components/ui/cx'
import type { DofusCard, DofusIndexView } from '@/lib/dofus-guides/index-view'
import { dofusPageStrings } from '@/lib/dofus-guides/strings'
import type { RichTextState } from '@/lib/guides/page'
import { indexTextDefaults, type IndexTexts } from '@/lib/site-copy/defaults'

import { DofusIndexIsland } from './DofusIndexIsland'
import './dofus-index.css'

/**
 * Las tarjetas que se ven al cargar, en el móvil (2 × 2) y en la primera fila del escritorio:
 * su huevo es la imagen más grande de la pantalla (el LCP) y no se difiere.
 */
const ABOVE_THE_FOLD = 4

/**
 * Lo de dentro de una tarjeta. Una publicada lleva además el brillo que sigue al ratón cuando la
 * isla la inclina (data-tilt, src/components/ui/tilt.ts); una «En preparación» no se mueve.
 */
export function CardInner({ card, priority }: { card: DofusCard; priority: boolean }) {
  return (
    <>
      <span className="dcard__art" aria-hidden="true">
        {card.egg && <Picture image={card.egg} alt="" sizes="104px" priority={priority} />}
      </span>
      {card.tagLabel && <span className="dcard__tag">{card.tagLabel}</span>}
      <span className="dcard__n">{card.name}</span>
      {card.meta.length > 0 && (
        <span className="dcard__m">
          <MetaParts parts={card.meta} separator={dofusPageStrings.metaSeparator} />
        </span>
      )}
      {card.disabled && <span className="ztag">{dofusPageStrings.preparing}</span>}
      {card.href && <CardFoil className="dcard__foil" />}
    </>
  )
}

/** Las tarjetas de los Dofus, sin buscador: el índice y el catálogo /sistema. */
export function DofusCards({ cards }: { cards: DofusCard[] }) {
  return (
    <ul className="dg-grid" role="list" data-dofus-grid="">
      {cards.map((card, index) => (
        <li
          key={card.slug}
          className="dcard-cell"
          data-search={card.search}
          data-tag={card.tag ?? ''}
          data-q={card.questRows}
        >
          <DofusCardLink card={card} priority={index < ABOVE_THE_FOLD} />
        </li>
      ))}
    </ul>
  )
}

/** El halo va en el color de Torre; el borde, en el de cada modo que llega a 3:1 (egg-line.ts). */
export function cardStyle(card: DofusCard) {
  return (
    card.color
      ? {
          '--egg': card.color,
          ...(card.line && {
            '--egg-line-dark': card.line.dark,
            '--egg-line-light': card.line.light,
          }),
        }
      : undefined
  ) as CSSProperties | undefined
}

function DofusCardLink({ card, priority }: { card: DofusCard; priority: boolean }) {
  return (
    <Card
      variant="tile"
      href={card.href}
      off={!card.href}
      tilt={Boolean(card.href)}
      className={cx('dcard', !card.href && 'dcard--off')}
      style={cardStyle(card)}
    >
      <CardInner card={card} priority={priority} />
    </Card>
  )
}

/**
 * El índice de las guías de Dofus (DESIGN.md, Dofus guides index): el título, la entradilla
 * de Torre y una tarjeta por Dofus en su orden. La isla añade el buscador, los filtros y la
 * inclinación de las tarjetas hacia el ratón; sin JavaScript se ven todas las tarjetas, quietas. Ninguna cifra en el título: cambian con el tiempo.
 */
export function DofusIndex({
  view,
  intro,
  texts = indexTextDefaults.dofusGuides,
}: {
  view: DofusIndexView
  intro: RichTextState | null
  /** El antetítulo y el título, de «Portada e índices». */
  texts?: IndexTexts['dofusGuides']
}) {
  return (
    <main id="contenido" className="dg-index" {...pageSection('dofus')}>
      <header className="dg-hero">
        <p className="dg-eyebrow">{texts.eyebrow}</p>
        <h1 className="dg-h1">{texts.title}</h1>
        {intro && <RichText className="dg-lead" data={intro} />}
      </header>
      <DofusIndexIsland filters={view.filters} />
      <DofusCards cards={view.cards} />
    </main>
  )
}
