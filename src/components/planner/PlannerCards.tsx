import type { CSSProperties } from 'react'

import { Card } from '@/components/ui/Card'
import { MetaParts } from '@/components/ui/MetaParts'
import { Picture } from '@/components/ui/Picture'
import type { DofusCard } from '@/lib/dofus-guides/cards'
import { dofusPageStrings } from '@/lib/dofus-guides/strings'

import './planner-cards.css'

/** Las tarjetas de arriba se ven al cargar: su huevo no se difiere. */
const ABOVE_THE_FOLD = 4

const CHECK = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)

/** Lo de dentro de una tarjeta: el huevo sobre su halo, el nombre y sus cifras. */
function CardInner({ card, priority }: { card: DofusCard; priority: boolean }) {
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
    </>
  )
}

/** El halo va en el color de Torre; el borde, en el de cada modo que llega a 3:1 (egg-line.ts). */
function cardStyle({ color, line }: DofusCard) {
  if (!color) return undefined
  return {
    '--egg': color,
    ...(line && { '--egg-line-dark': line.dark, '--egg-line-light': line.light }),
  } as CSSProperties
}

/**
 * Las tarjetas de los Dofus como interruptores (DESIGN.md, Dofus planner): un
 * botón con `aria-pressed` por Dofus publicado. La isla (planner-island.ts) les da el estado y
 * «Te faltan N de M»; sin ella, y para quien no tiene Premium (`locked`), la lista es inerte.
 */
export function PlannerCards({ cards, locked }: { cards: DofusCard[]; locked: boolean }) {
  return (
    <ul className="dg-grid plan-grid" role="list" data-plan-grid="" inert={locked}>
      {cards.map((card, index) => (
        <li key={card.slug} className="dcard-cell">
          <Card
            variant="tile"
            as="button"
            type="button"
            className="dcard"
            style={cardStyle(card)}
            aria-pressed="false"
            data-pick={card.slug}
          >
            <CardInner card={card} priority={index < ABOVE_THE_FOLD} />
            {!locked && <span className="plan-card__note" data-plan-note="" />}
            <span className="plan-card__ck" aria-hidden="true">
              {CHECK}
            </span>
          </Card>
        </li>
      ))}
    </ul>
  )
}
