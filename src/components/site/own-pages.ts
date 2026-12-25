// Las páginas propias de la web que no salen de una colección, para la búsqueda (DESIGN.md,
// Layout: Search): los juegos, el planificador, Premium, las novedades, el tablero y los
// intercambios. Solo lo usa el servidor: la cabecera las recibe ya en su índice.
import { boardPageStrings } from '@/components/board/page-strings'
import { gameStrings } from '@/components/games/strings'
import { newsStrings } from '@/components/news/strings'
import { premiumStrings } from '@/components/premium/premium-strings'
import { tradesPageStrings } from '@/components/trades/page-strings'
import { boardEnabled } from '@/lib/board/flag'
import { GAMES_PATH } from '@/lib/games/path'
import { membersMode } from '@/lib/members/flags'
import { NEWS_PATH } from '@/lib/news/path'
import type { PageNavItem } from '@/lib/pages/page'
import { PLANNER_HREF, plannerStrings } from '@/lib/planner/client/strings'
import { tradesEnabled } from '@/lib/trades/flag'

import { BOARD, TRADES } from './account-links'
import type { Section } from './nav'

type Env = Record<string, string | undefined>

const page = (name: string, href: string): PageNavItem => ({ name, slug: href.slice(1), href })

/**
 * Con su título de siempre; lo que está apagado en este entorno no se nombra. La búsqueda es
 * pública, así que lo de las cuentas sale solo cuando están abiertas a todos, nunca en la beta.
 */
export function ownPages(env: Env): PageNavItem[] {
  const open = membersMode(env) === 'on'
  return [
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
 * Las que salen con «Próximamente» no se abren, así que no se buscan.
 */
export const sectionPages = (sections: Section[]): PageNavItem[] =>
  sections.filter((section) => !section.soon).map(({ title, href }) => page(title, href))
