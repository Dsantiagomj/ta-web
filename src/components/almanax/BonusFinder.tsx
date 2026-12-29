import { lazy, Suspense, type ComponentProps, type ReactNode } from 'react'

import type { BonusExample } from '@/lib/almanax/search'
import type { AlmanaxDay } from '@/lib/almanax/types'

import { DayHits } from './DayHits'
import { almanaxStrings, FINDER_ID } from './strings'

// En su archivo: Next manda a cada visita el código de cliente que la página importe, y el
// buscador es solo de Premium.
const BonusSearch = lazy(() => import('./BonusSearch'))

const EXAMPLE_DAYS = 3

/**
 * El buscador de bonus de Premium y, para los demás, qué hace con una búsqueda de ejemplo. La
 * página es la misma para todos: hasta que contesta /api/me, decide el CSS con
 * `html[data-premium]`.
 */
export function BonusFinder({
  premium,
  today,
  invitation,
  example,
  get,
  onOpen,
  onRefused,
}: {
  /** `null` hasta saberlo (use-premium.ts). */
  premium: boolean | null
  today: string
  /** Lo que ve quien no tiene Premium, del servidor (Invitation.tsx). */
  invitation: ReactNode
  /** La búsqueda de ejemplo; `null` si ninguna sale en los días de la página. */
  example: BonusExample | null
  get: (date: string) => AlmanaxDay | undefined
  onOpen: (date: string) => void
  /** El servidor no da los días: sin sesión o sin Premium. Siempre la misma función. */
  onRefused: () => void
}) {
  return (
    <section className="ax-sec ax-find" id={FINDER_ID} aria-labelledby="ax-find">
      {premium ? (
        <Suspense>
          <BonusSearch today={today} onOpen={onOpen} onRefused={onRefused} />
        </Suspense>
      ) : (
        <Example
          today={today}
          invitation={invitation}
          example={example}
          get={get}
          onOpen={onOpen}
        />
      )}
    </section>
  )
}

/** La invitación, con los próximos días de la búsqueda de ejemplo. */
function Example({
  today,
  invitation,
  example,
  get,
  onOpen,
}: Pick<
  ComponentProps<typeof BonusFinder>,
  'today' | 'invitation' | 'example' | 'get' | 'onOpen'
>) {
  // Con una copia de ayer, sin el día que ya pasó.
  const days = (example?.dates ?? [])
    .filter((date) => date >= today)
    .slice(0, EXAMPLE_DAYS)
    .flatMap((date) => get(date) ?? [])
  return (
    <div className="ax-invite">
      {invitation}
      {example && days.length > 0 && (
        <figure>
          <figcaption>
            {almanaxStrings.example} <b>{example.text}</b>
          </figcaption>
          <DayHits today={today} days={days} onOpen={onOpen} />
        </figure>
      )}
    </div>
  )
}
