import type { MemberFilter, MemberSort } from '@/lib/members/member-list'
import { NAV_MEMBERS_PATH } from '@/lib/admin/panel-nav'

/** Dónde vive la vista «Cuentas de la web», bajo la ruta del panel: /admin/miembros (payload.config.ts). */
export { NAV_MEMBERS_PATH as MEMBERS_PATH }

/** El filtro y el orden en la dirección: `?ver=` y `?orden=`. El de siempre no se escribe. */
const FILTERS: Record<Exclude<MemberFilter, 'all'>, string> = {
  premium: 'premium',
  free: 'sin-premium',
  blocked: 'bloqueadas',
}
export const SORTS: Record<MemberSort, string> = {
  newest: '',
  oldest: 'antiguas',
  lastSeen: 'visita',
  premiumEnd: 'vence',
}

/** Lo que la vista enseña: va en la dirección y vuelve en cada acción. */
export type ListState = {
  query: string
  filter: MemberFilter
  sort: MemberSort
  page: number
  /** La cuenta que sale abierta, para seguir donde se estaba tras una acción. */
  open: string
}

const keyOf = <Key extends string>(map: Record<Key, string>, value: string, fallback: Key): Key =>
  (Object.keys(map) as Key[]).find((key) => value !== '' && map[key] === value) ?? fallback

/** El texto que llega de fuera, sin el carácter nulo: Postgres no lo admite y daría un error 500. */
export const cleanText = (value: string) => value.replaceAll('\0', '')

/** Lee la lista de la dirección o de un formulario; lo que no se conoce vale como lo de siempre. */
export function readListState(read: (key: string) => string): ListState {
  const page = Number(read('pag'))
  return {
    query: cleanText(read('q')).trim(),
    filter: keyOf<MemberFilter>({ all: '', ...FILTERS }, read('ver'), 'all'),
    sort: keyOf(SORTS, read('orden'), 'newest'),
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
    open: read('cuenta'),
  }
}

/** Los campos de la dirección que llevan a esa lista, sin los de siempre. */
export function listFields(state: Partial<ListState>): [string, string][] {
  const { query = '', filter = 'all', sort = 'newest', page = 1, open = '' } = state
  const fields: [string, string][] = [
    ['q', query],
    ['ver', filter === 'all' ? '' : FILTERS[filter]],
    ['orden', SORTS[sort]],
    ['pag', page > 1 ? String(page) : ''],
    ['cuenta', open],
  ]
  return fields.filter(([, value]) => value !== '')
}

/** La dirección de esa lista, con un aviso si lo hay. */
export function listHref(adminRoute: string, state: Partial<ListState>, notice?: string): string {
  const params = new URLSearchParams(listFields(state))
  if (notice) params.set('notice', notice)
  const search = params.toString()
  return `${adminRoute}${NAV_MEMBERS_PATH}${search ? `?${search}` : ''}`
}
