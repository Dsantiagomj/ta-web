import { useEffect, useMemo, useState } from 'react'

import { monthOf } from '@/lib/almanax/day'
import {
  offeringsOf,
  planDates,
  teamsOf,
  timesOf,
  type AlmanaxPlan,
  type Offering,
  type ServerTeam,
} from '@/lib/almanax/plan'
import { getMe, subscribe, type MeProfile } from '@/lib/site/me'

import { usePlan } from './plan-store'
import type { AlmanaxDays } from './use-days'

/** Los servidores de los personajes de la cuenta; ninguno sin sesión. */
function useTeams(): Pick<ShoppingList, 'teams' | 'signedIn'> {
  // `null`: sin sesión.
  const [characters, setCharacters] = useState<MeProfile[] | null>(null)
  // Pregunta por la cuenta (/api/me) y escucha sus cambios.
  useEffect(() => {
    let live = true
    const ask = async () => {
      const me = await getMe()
      if (live && me) setCharacters(me.signedIn ? me.profiles : null)
    }
    void ask()
    const stop = subscribe(() => void ask())
    return () => {
      live = false
      stop()
    }
  }, [])
  const teams = useMemo(() => teamsOf(characters ?? []), [characters])
  return { teams, signedIn: characters !== null }
}

export interface ShoppingList {
  plan: AlmanaxPlan
  teams: ServerTeam[]
  signedIn: boolean
  today: string
  dates: string[]
  /** Las ofrendas de cada día. */
  times: number
  offerings: Offering[]
  /** Si faltan días: porque vienen de camino o porque no llegaron. */
  pending: 'loading' | 'failed' | null
  retry: () => void
}

/** La lista de ofrendas, la misma en la página y en la ventana de encima del juego. */
export function useShoppingList(days: AlmanaxDays, today: string, last: string): ShoppingList {
  const plan = usePlan()
  const { teams, signedIn } = useTeams()
  const dates = planDates(plan, today, last)
  const times = timesOf(plan, teams)
  const { load } = days
  const missing = [...new Set(dates.filter((date) => !days.get(date)).map(monthOf))]
    .filter((month) => days.stateOf(month) !== 'ready')
    .join()

  // Pide al servidor los meses de la lista que faltan.
  useEffect(() => {
    if (missing) for (const month of missing.split(',')) load(month)
  }, [missing, load])

  return {
    plan,
    teams,
    signedIn,
    today,
    dates,
    times,
    offerings: offeringsOf(
      dates.flatMap((date) => days.get(date) ?? []),
      times,
    ),
    pending: !missing
      ? null
      : missing.split(',').some((month) => days.stateOf(month) === 'failed')
        ? 'failed'
        : 'loading',
    retry: () => {
      for (const month of missing.split(',')) load(month)
    },
  }
}
