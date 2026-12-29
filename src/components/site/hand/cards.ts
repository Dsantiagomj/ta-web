import {
  cardArt,
  landscape,
  placeArt,
  type SceneArt,
  temple,
  worldArt,
} from '@/components/home/scene-art'
import { homeStrings } from '@/components/home/strings'
import { PLANNER_HREF } from '@/lib/planner/client/strings'

import { BOARD, TRADES } from '../account-links'
import { type GameImage, type NavLink, openSections, type Section, type SectionKey } from '../nav'
import { siteShellStrings } from '../strings'

// Las cartas del pie (docs/agents/design/shell.md, Footer): cada sitio de la web, con el arte de
// su carta, su objeto del juego y el paisaje que abre el zaap al señalarla.

export interface HandCard {
  href: string
  name: string
  text: string
  art: SceneArt
  /** El objeto del juego; sin él, la ventana de `window`. */
  thing?: GameImage
  window?: 'overlay' | 'import'
  land: Pick<SceneArt, 'src' | 'srcSet'>
}

const s = siteShellStrings.footer.cards
const deal = homeStrings.deal.cards

/** Una herramienta: su carta y qué pide para usarla. */
export type ToolCard = HandCard & { tag: keyof typeof homeStrings.tools.tag }

const SECTION_ART: Record<
  Exclude<SectionKey, 'juegos' | 'comunidad'>,
  Pick<HandCard, 'art' | 'land'>
> = {
  misiones: { art: cardArt('world'), land: worldArt },
  dofus: { art: cardArt('dofus'), land: temple },
  checklists: { art: cardArt('lineup'), land: landscape('otomai') },
  almanax: { art: cardArt('almanax'), land: landscape('santuario') },
  clases: { art: cardArt('lineup'), land: landscape('torre') },
  mazmorras: { art: cardArt('overlay'), land: placeArt('otomai') },
}

/** Lo que enseña este entorno: las secciones de «Navegación», las cuentas y los sitios abiertos. */
interface Open {
  sections: Section[]
  places: NavLink[]
  planner: boolean
}

/**
 * Las herramientas abiertas: las cartas del pie y la escena de «Herramientas» de la cabecera. Las
 * dos sin página propia llevan a su pestaña de «Herramientas para jugar», en la portada.
 */
export function toolCards({ sections, places, planner }: Open): ToolCard[] {
  const community = sections.some(({ key, soon }) => key === 'comunidad' && !soon)
  const games = openSections(sections).find(({ key }) => key === 'juegos')
  const place = (href: string, card: Omit<ToolCard, 'href' | 'name' | 'thing' | 'tag'>) =>
    places
      .filter((each) => community && each.href === href)
      .map(({ name, image }): ToolCard => ({ ...card, href, name, thing: image, tag: 'account' }))
  const account = (card: Omit<ToolCard, 'tag'>): ToolCard[] =>
    planner ? [{ ...card, tag: 'premium' }] : []

  return [
    ...account({
      ...deal.planner,
      href: PLANNER_HREF,
      art: cardArt('planner'),
      thing: { src: '/img/game/dofus/dofus-de-los-hielos.webp', size: 128 },
      land: placeArt('morsaguino'),
    }),
    ...(games
      ? [
          {
            href: games.href,
            name: games.title,
            text: deal.games.text,
            thing: games.icon,
            art: cardArt('games'),
            land: landscape('feria'),
            tag: 'free' as const,
          },
        ]
      : []),
    ...place(BOARD, {
      text: deal.board.text,
      art: cardArt('board'),
      land: placeArt('nidas'),
    }),
    ...place(TRADES, {
      text: deal.trades.text,
      art: cardArt('trades'),
      land: landscape('isla-otomai'),
    }),
    ...account({
      ...deal.overlay,
      href: '/#t-overlay',
      art: cardArt('overlay'),
      window: 'overlay',
      land: placeArt('paso-2'),
    }),
    ...account({
      ...deal.import,
      href: '/#t-import',
      art: cardArt('import'),
      window: 'import',
      land: placeArt('tienda'),
    }),
  ]
}

export const handCards = (open: Open): HandCard[] => [
  // Las secciones, en el orden de «Navegación»; Juegos va con las herramientas.
  ...openSections(open.sections).flatMap(({ key, title, href, icon }): HandCard[] =>
    key === 'juegos' || key === 'comunidad'
      ? []
      : [{ href, name: title, thing: icon, text: s[key], ...SECTION_ART[key] }],
  ),
  ...toolCards(open),
]
