import { navStrings } from './nav-strings'

// S1: el menú del panel por tarea (src/components/admin/panel-nav). Payload agrupa por
// `admin.group` (Contenido, Imágenes, Datos del juego, Ajustes); aquí se reparte por lo que
// Torre hace: escribir, buscar recursos, ajustar. Es una función pura de las colecciones y
// los globales que la cuenta puede leer, así que se prueba sin Payload. El `admin.group` de
// cada colección no cambia: el panel de control y las pruebas se apoyan en él.

/** Los iconos que usa el menú y el buscador (panel-nav/icons.tsx). */
export type NavIconName =
  | 'home'
  | 'scroll'
  | 'trophy'
  | 'layers'
  | 'egg'
  | 'check'
  | 'file'
  | 'image'
  | 'db'
  | 'gear'
  | 'book'
  | 'search'
  | 'plus'
  | 'door'
  | 'chat'

/** Una colección o un global que la cuenta puede abrir. */
export type NavEntity = { kind: 'collection' | 'global'; slug: string; label: string }

/** Un enlace del menú. `path` va tras la ruta del panel: '' es el inicio, '/guia' la guía. */
export type NavLink = {
  type: 'link'
  id: string
  label: string
  icon?: NavIconName
  path: string
  /** Solo está activo en esa dirección, no en las que cuelgan de ella. */
  exact?: boolean
  /** Cuántas cosas esperan en esa página (el número junto al nombre). Sin él, no sale. */
  badge?: number
}

/** Un grupo plegado: se abre solo si la página abierta está dentro. */
export type NavFold = {
  type: 'fold'
  id: string
  label: string
  icon: NavIconName
  note?: string
  items: NavLink[]
}

export type NavNode = NavLink | NavFold

export type NavSection = { id: string; label?: string; nodes: NavNode[] }

export type PanelNavModel = { main: NavSection[]; footer: NavNode[] }

const COLLECTION = 'collection'

/** Las entradas sueltas de «Escribir», en orden. */
const WRITE: [slug: string, icon: NavIconName][] = [
  ['quest-guides', 'scroll'],
  ['achievement-pages', 'trophy'],
  ['achievement-groups', 'layers'],
  ['dofus-guides', 'egg'],
  ['checklists', 'check'],
]

/** Lo que cuelga de «Más páginas»: [tipo, slug]. */
const MORE_PAGES: [NavEntity['kind'], string][] = [
  ['collection', 'class-pages'],
  ['collection', 'dungeon-pages'],
  ['collection', 'pages'],
  ['global', 'dofus-guides-index'],
  ['global', 'checklists-index'],
]

const RESOURCES: [slug: string, icon: NavIconName][] = [['media', 'image']]

/** Los datos que vienen de DofusDB, en el orden en que Torre los consulta. */
const GAME_DATA: [NavEntity['kind'], string][] = [
  ['collection', 'quests'],
  ['collection', 'achievements'],
  ['collection', 'items'],
  ['collection', 'monsters'],
  ['collection', 'dungeons'],
  ['collection', 'npcs'],
  ['collection', 'subareas'],
  ['collection', 'achievement-categories'],
  ['collection', 'almanax-days'],
  ['collection', 'game-data-refreshes'],
]

const SETTINGS: [NavEntity['kind'], string][] = [
  ['global', 'site-settings'],
  ['global', 'index-texts'],
  ['global', 'navigation'],
  ['global', 'ads'],
  ['collection', 'redirects'],
  ['collection', 'users'],
  ['collection', 'beta-testers'],
]

/**
 * La guía del panel cuelga de /admin/guia. Es PANEL_GUIDE_PATH (panel-guide.ts), repetida
 * aquí para que el navegador no cargue todos los textos del panel; una prueba las iguala.
 */
export const NAV_GUIDE_PATH = '/guia'

/** La cola de «Comentarios» (CMT-4) cuelga de /admin/comentarios: la vista de payload.config.ts. */
export const NAV_COMMENTS_PATH = '/comentarios'

/** «Cuentas de la web» (ENT-2) cuelga de /admin/miembros: la vista de payload.config.ts. */
export const NAV_MEMBERS_PATH = '/miembros'

/** «Cuentas por dispositivo» cuelga de /admin/dispositivos: la vista de payload.config.ts. */
export const NAV_DEVICES_PATH = '/dispositivos'

const entityPath = (entity: NavEntity) =>
  `/${entity.kind === COLLECTION ? 'collections' : 'globals'}/${entity.slug}`

/** El nombre del menú: el nuestro si lo hay, el de Payload si no. */
const labelOf = (entity: NavEntity) =>
  (entity.kind === COLLECTION ? navStrings.labels[entity.slug] : undefined) ?? entity.label

/**
 * Reparte las entidades visibles por tarea. Lo que no está en ninguna lista sale en «Otros»,
 * con el nombre de Payload y en el orden de la configuración: nada se pierde.
 */
export function buildPanelNav(
  entities: NavEntity[],
  { members = false, comments }: { members?: boolean; comments?: { pending: number } } = {},
): PanelNavModel {
  const find = (kind: NavEntity['kind'], slug: string) =>
    entities.find((entity) => entity.kind === kind && entity.slug === slug)
  const used = new Set<NavEntity>()

  const toLink = (entity: NavEntity, icon?: NavIconName): NavLink => {
    used.add(entity)
    return {
      type: 'link',
      id: `${entity.kind}-${entity.slug}`,
      label: labelOf(entity),
      ...(icon ? { icon } : {}),
      path: entityPath(entity),
    }
  }
  const links = (list: [NavEntity['kind'], string][]): NavLink[] =>
    list.flatMap(([kind, slug]) => {
      const entity = find(kind, slug)
      return entity ? [toLink(entity)] : []
    })
  const fold = (
    id: string,
    label: string,
    icon: NavIconName,
    items: NavLink[],
    note?: string,
  ): NavNode[] =>
    items.length ? [{ type: 'fold', id, label, icon, items, ...(note ? { note } : {}) }] : []
  const single = (list: [string, NavIconName][]): NavNode[] =>
    list.flatMap(([slug, icon]) => {
      const entity = find('collection', slug)
      return entity ? [toLink(entity, icon)] : []
    })

  const pending: NavLink = {
    type: 'link',
    id: 'pending',
    label: navStrings.pending,
    icon: 'home',
    path: '',
    exact: true,
  }

  // Solo para quien modera: la vista y sus acciones lo vuelven a comprobar en el servidor.
  const commentsLink: NavLink[] = comments
    ? [
        {
          type: 'link',
          id: 'comments',
          label: navStrings.comments,
          icon: 'chat',
          path: NAV_COMMENTS_PATH,
          ...(comments.pending > 0 ? { badge: comments.pending } : {}),
        },
      ]
    : []
  const write = [
    ...single(WRITE),
    ...commentsLink,
    ...fold('more-pages', navStrings.more, 'file', links(MORE_PAGES)),
  ]
  const resources = [
    ...single(RESOURCES),
    ...fold('game-data', navStrings.gameData, 'db', links(GAME_DATA), navStrings.gameDataNote),
  ]
  // Solo para administradores: la vista y sus acciones lo vuelven a comprobar en el servidor.
  const membersLink: NavLink[] = members
    ? [
        { type: 'link', id: 'members', label: navStrings.members, path: NAV_MEMBERS_PATH },
        { type: 'link', id: 'devices', label: navStrings.devices, path: NAV_DEVICES_PATH },
      ]
    : []
  const settings = fold('settings', navStrings.settings, 'gear', [
    ...links(SETTINGS),
    ...membersLink,
  ])

  const leftovers = entities.filter((entity) => !used.has(entity)).map((entity) => toLink(entity))

  const sections: NavSection[] = [
    { id: 'pending', nodes: [pending] },
    { id: 'write', label: navStrings.sections.write, nodes: write },
    { id: 'resources', label: navStrings.sections.resources, nodes: resources },
    { id: 'other', label: navStrings.sections.other, nodes: leftovers },
  ]

  const guide: NavLink = {
    type: 'link',
    id: 'guide',
    label: navStrings.guide,
    icon: 'book',
    path: NAV_GUIDE_PATH,
  }

  return {
    main: sections.filter((section) => section.nodes.length > 0),
    footer: [...settings, guide],
  }
}

/**
 * Si `pathname` es la página de `href` o una que cuelga de ella (un documento de la
 * colección). Con `exact`, solo la propia: «Pendiente» no se marca en todo el panel.
 */
export function isActivePath(pathname: string, href: string, exact = false): boolean {
  const here = pathname.replace(/\/+$/, '') || '/'
  const target = href.replace(/\/+$/, '') || '/'
  if (here === target) return true
  return !exact && here.startsWith(`${target}/`)
}

/** Lo que Payload sabe de una colección o un global antes de decidir si va al menú. */
export type ConfigEntity = NavEntity & { group?: unknown }

type Permissions = {
  collections?: Record<string, { read?: boolean } | undefined>
  globals?: Record<string, { read?: boolean } | undefined>
}

/**
 * Las entidades que van al menú: las que Payload deja ver (`visibleEntities`: no ocultas),
 * las que la cuenta puede leer y las que no se sacan del menú con `admin.group: false`.
 * Mismas reglas que el menú de Payload, para que ocultar algo siga funcionando.
 */
export function pickNavEntities(
  entities: ConfigEntity[],
  options: {
    visible: { collections: string[]; globals: string[] }
    permissions: Permissions | null | undefined
  },
): NavEntity[] {
  return entities
    .filter((entity) => {
      if (entity.group === false) return false
      const plural = entity.kind === COLLECTION ? 'collections' : 'globals'
      if (!options.visible[plural].includes(entity.slug)) return false
      return Boolean(options.permissions?.[plural]?.[entity.slug]?.read)
    })
    .map(({ kind, slug, label }) => ({ kind, slug, label }))
}
