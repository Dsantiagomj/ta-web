import { almanaxMonthUrl } from '@/lib/almanax/path'
import type { AlmanaxDay } from '@/lib/almanax/types'
import { apiFetch } from '@/lib/site/api-fetch'

/** Los días de un mes; `null` si no llegaron. Iguales para todos, y se guardan (http.ts). */
export async function loadMonth(month: string): Promise<AlmanaxDay[] | null> {
  const { ok, data } = await apiFetch<{ days: AlmanaxDay[] }>(almanaxMonthUrl(month), {
    cache: 'default',
  })
  return ok && data ? data.days : null
}
