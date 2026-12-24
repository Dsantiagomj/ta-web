import { CardInner, cardStyle } from '@/components/dofus/DofusIndex'
import { Card } from '@/components/ui/Card'
import type { DofusCard } from '@/lib/dofus-guides/index-view'

/** Las tarjetas de arriba se ven al cargar: su huevo no se difiere (como en el índice). */
const ABOVE_THE_FOLD = 4

const CHECK = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)

/**
 * Las tarjetas reales del índice de Dofus como interruptores (DESIGN.md, Dofus planner): un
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
