import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react'

import type { BonusExample } from '@/lib/almanax/search'
import type { AlmanaxDay } from '@/lib/almanax/types'
import { getMe, subscribe } from '@/lib/site/me'

import { DayHits } from './DayHits'
import { finderStrings as s } from './finder-strings'

// En su archivo: Next manda a cada visita el código de cliente que la página importe, y el
// buscador es solo de Premium.
const BonusSearch = lazy(() => import('./BonusSearch'))

const EXAMPLE_DAYS = 3

/** Adónde lleva el acceso de la cabecera. */
export const FINDER_ID = 'buscar-bonus'

/**
 * Si quien mira tiene Premium; `null` hasta saberlo. Sin respuesta de /api/me vale la pista de
 * `html[data-premium]`: los días los da el servidor, que lo comprueba.
 */
function usePremium(): [boolean | null, (premium: boolean) => void] {
  const [premium, setPremium] = useState<boolean | null>(null)
  // Pregunta por la cuenta (/api/me) y escucha sus cambios.
  useEffect(() => {
    let live = true
    const ask = async () => {
      const me = await getMe()
      if (!live) return
      setPremium(
        me ? me.signedIn && me.premium : document.documentElement.hasAttribute('data-premium'),
      )
    }
    void ask()
    const stop = subscribe(() => void ask())
    return () => {
      live = false
      stop()
    }
  }, [])
  return [premium, setPremium]
}

/**
 * El buscador de bonus de Premium y, para los demás, qué hace con una búsqueda de ejemplo. La
 * página es la misma para todos: hasta que contesta /api/me, decide el CSS con
 * `html[data-premium]`.
 */
export function BonusFinder({
  today,
  invitation,
  example,
  get,
  onOpen,
}: {
  today: string
  /** Lo que ve quien no tiene Premium, del servidor (Invitation.tsx). */
  invitation: ReactNode
  /** La búsqueda de ejemplo; `null` si ninguna sale en los días de la página. */
  example: BonusExample | null
  get: (date: string) => AlmanaxDay | undefined
  onOpen: (date: string) => void
}) {
  const [premium, setPremium] = usePremium()
  const refused = useCallback(() => setPremium(false), [setPremium])
  return (
    <section
      className="ax-sec ax-find"
      id={FINDER_ID}
      aria-labelledby="ax-find"
      data-free={premium === false ? '' : undefined}
    >
      {premium ? (
        <Suspense>
          <BonusSearch today={today} onOpen={onOpen} onRefused={refused} />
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
function Example({ today, invitation, example, get, onOpen }: ComponentProps<typeof BonusFinder>) {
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
            {s.example} <b>{example.text}</b>
          </figcaption>
          <DayHits today={today} days={days} onOpen={onOpen} />
        </figure>
      )}
    </div>
  )
}
