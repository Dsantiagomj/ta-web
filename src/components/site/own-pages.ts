// Las páginas propias de la web que no salen de una colección: las de la búsqueda (DESIGN.md,
// Layout: Search) y los sitios de Comunidad (Layout: Header). Son el Almanax, los juegos, el planificador,
// Premium, las novedades, el tablero y los intercambios. Solo lo usa el servidor: la cabecera
// las recibe ya en su índice.
import { almanaxStrings } from '@/components/almanax/strings'
import { boardPageStrings } from '@/components/board/page-strings'
import { gameStrings } from '@/components/games/strings'
import { newsStrings } from '@/components/news/strings'
import { premiumStrings } from '@/components/premium/premium-strings'
import { tradesPageStrings } from '@/components/trades/page-strings'
import { ALMANAX_PATH } from '@/lib/almanax/path'
import { boardEnabled } from '@/lib/board/flag'
import { GAMES_PATH } from '@/lib/games/path'
import { membersMode } from '@/lib/members/flags'
import { NEWS_PATH } from '@/lib/news/path'
import type { PageNavItem } from '@/lib/pages/page'
import { PLANNER_HREF, plannerStrings } from '@/lib/planner/client/strings'
import { tradesEnabled } from '@/lib/trades/flag'

import { BOARD, TRADES } from './account-links'
import { type NavLink, openSections, type Section } from './nav'
import { siteShellStrings } from './strings'

type Env = Record<string, string | undefined>

/**
 * La cabecera, el pie y la portada son iguales para todos, así que lo de las cuentas se enlaza
 * solo cuando están abiertas a todos, nunca en la beta (docs/agents/members.md, Modes).
 */
export const plannerOpen = (env: Env) => membersMode(env) === 'on'

const page = (name: string, href: string): PageNavItem => ({ name, slug: href.slice(1), href })

/**
 * Con su título de siempre; lo que está apagado en este entorno no se nombra. La búsqueda es
 * pública, así que lo de las cuentas sale solo cuando están abiertas a todos, nunca en la beta.
 */
export function ownPages(env: Env): PageNavItem[] {
  const open = plannerOpen(env)
  return [
    page(almanaxStrings.title, ALMANAX_PATH),
    ...Object.entries(gameStrings.name).map(([game, name]) => page(name, `${GAMES_PATH}/${game}`)),
    ...(open ? [page(plannerStrings.title, PLANNER_HREF)] : []),
    ...(open && boardEnabled(env) ? [page(boardPageStrings.title, BOARD)] : []),
    ...(open && tradesEnabled(env) ? [page(tradesPageStrings.title, TRADES)] : []),
    page(premiumStrings.title, '/premium'),
    page(newsStrings.title, NEWS_PATH),
  ]
}

/**
 * Las secciones del menú como páginas, para la portada y /buscar, que no tienen el menú a mano.
 * Las «Próximamente» y Comunidad no tienen página: no se buscan.
 */
export const sectionPages = (sections: Section[]): PageNavItem[] =>
  openSections(sections).map(({ title, href }) => page(title, href))

/**
 * Los sitios de Comunidad, para el menú y el pie: el Tablero y el Intercambio de almas, si están
 * encendidos en este entorno. El Discord va aparte: su enlace es de «Ajustes del sitio».
 */
export function communityPlaces(env: Env): NavLink[] {
  if (membersMode(env) !== 'on') return []
  const { board, trades } = siteShellStrings.community
  return [
    ...(boardEnabled(env)
      ? [
          {
            name: boardPageStrings.title,
            href: BOARD,
            image: { src: '/img/game/tablero.webp', size: 64 },
            description: board,
          },
        ]
      : []),
    ...(tradesEnabled(env)
      ? [
          {
            name: tradesPageStrings.title,
            href: TRADES,
            image: { src: '/img/game/piedras-de-alma/gigantesca.webp', size: 64 },
            description: trades,
          },
        ]
      : []),
  ]
}
