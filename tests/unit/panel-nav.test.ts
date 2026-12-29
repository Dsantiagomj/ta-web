import { describe, expect, it } from 'vitest'

import { PANEL_GUIDE_PATH } from '@/lib/admin/panel-guide'
import {
  NAV_GUIDE_PATH,
  buildPanelNav,
  isActivePath,
  pickNavEntities,
  type NavEntity,
  type NavFold,
  type NavLink,
  type NavNode,
} from '@/lib/admin/panel-nav'

// S1: el menú del panel por tarea. La agrupación es una función pura de lo que la cuenta
// puede leer: Payload entrega las colecciones y el menú las reparte por su dirección.

const collection = (slug: string, label = slug): NavEntity => ({ kind: 'collection', slug, label })
const global = (slug: string, label = slug): NavEntity => ({ kind: 'global', slug, label })

/** Las colecciones y globales de Torre, en el orden de payload.config.ts. */
const ALL: NavEntity[] = [
  collection('quest-guides', 'Guías de misiones'),
  collection('achievement-pages', 'Logros'),
  collection('achievement-groups', 'Metalogros'),
  collection('dofus-guides', 'Guías de Dofus'),
  collection('checklists', 'Checklists'),
  collection('pages', 'Páginas'),
  collection('class-pages', 'Clases'),
  collection('dungeon-pages', 'Mazmorras'),
  collection('media', 'Imágenes'),
  collection('quests', 'Misiones del juego'),
  collection('items', 'Objetos del juego'),
  collection('monsters', 'Monstruos del juego'),
  collection('dungeons', 'Mazmorras del juego'),
  collection('npcs', 'PNJ del juego'),
  collection('subareas', 'Subzonas del juego'),
  collection('achievement-categories', 'Categorías de logros del juego'),
  collection('achievements', 'Logros del juego'),
  collection('almanax-days', 'Días del Almanax'),
  collection('game-data-refreshes', 'Refrescos de datos'),
  collection('redirects', 'Redirecciones'),
  collection('users', 'Usuarios del panel'),
  collection('beta-testers', 'Testers de la beta'),
  global('dofus-guides-index', 'Índice de guías de Dofus'),
  global('checklists-index', 'Índice de checklists'),
  global('site-settings', 'Ajustes del sitio'),
  global('index-texts', 'Portada e índices'),
  global('navigation', 'Navegación'),
  global('ads', 'Publicidad'),
]

const labels = (nodes: NavNode[]) => nodes.map((node) => node.label)
const fold = (nodes: NavNode[], label: string) =>
  nodes.find((node): node is NavFold => node.type === 'fold' && node.label === label)
const link = (nodes: NavNode[], label: string) =>
  nodes.find((node): node is NavLink => node.type === 'link' && node.label === label)

describe('buildPanelNav', () => {
  it('reparte el menú por tarea: Pendiente, Escribir, Recursos y el pie', () => {
    const nav = buildPanelNav(ALL)

    expect(nav.main.map((section) => section.label)).toEqual([undefined, 'Escribir', 'Recursos'])
    expect(labels(nav.main[0]!.nodes)).toEqual(['Pendiente'])
    expect(link(nav.main[0]!.nodes, 'Pendiente')).toMatchObject({ path: '', exact: true })

    const write = nav.main[1]!.nodes
    expect(labels(write)).toEqual([
      'Guías de misiones',
      'Logros',
      'Metalogros',
      'Guías de Dofus',
      'Checklists',
      'Más páginas',
    ])
    expect(link(write, 'Logros')?.path).toBe('/collections/achievement-pages')
    expect(labels(fold(write, 'Más páginas')!.items)).toEqual([
      'Clases',
      'Mazmorras',
      'Páginas sueltas',
      'Índice de guías de Dofus',
      'Índice de checklists',
    ])
    expect(fold(write, 'Más páginas')!.items.at(-1)?.path).toBe('/globals/checklists-index')

    const resources = nav.main[2]!.nodes
    expect(labels(resources)).toEqual(['Imágenes', 'Datos del juego'])
    const gameData = fold(resources, 'Datos del juego')!
    expect(gameData.note).toBe('Vienen del juego. Solo corriges un nombre o un nivel.')
    expect(labels(gameData.items)).toEqual([
      'Misiones',
      'Logros del juego',
      'Objetos',
      'Monstruos',
      'Mazmorras del juego',
      'PNJ',
      'Subzonas',
      'Categorías de logros',
      'Almanax',
      'Refrescos de datos',
    ])

    expect(labels(nav.footer)).toEqual(['Ajustes', 'Guía del panel'])
    expect(labels(fold(nav.footer, 'Ajustes')!.items)).toEqual([
      'Ajustes del sitio',
      'Portada e índices',
      'Navegación',
      'Publicidad',
      'Redirecciones',
      'Usuarios del panel',
      'Testers de la beta',
    ])
    expect(link(nav.footer, 'Guía del panel')?.path).toBe('/guia')
  })

  it('a un administrador le añade «Cuentas de la web» y «Cuentas por dispositivo» al final de «Ajustes»; al resto, no', () => {
    const admin = buildPanelNav(ALL, { members: true })
    const settings = fold(admin.footer, 'Ajustes')!
    expect(settings.items.slice(-2)).toEqual([
      expect.objectContaining({ label: 'Cuentas de la web', path: '/miembros' }),
      expect.objectContaining({ label: 'Cuentas por dispositivo', path: '/dispositivos' }),
    ])

    const others = labels(fold(buildPanelNav(ALL).footer, 'Ajustes')!.items)
    expect(others).not.toContain('Cuentas de la web')
    expect(others).not.toContain('Cuentas por dispositivo')
    // Un administrador sin ningún ajuste a la vista también llega a las vistas.
    const bare = buildPanelNav([], { members: true })
    expect(labels(fold(bare.footer, 'Ajustes')!.items)).toEqual([
      'Cuentas de la web',
      'Cuentas por dispositivo',
    ])
  })

  it('a quien modera le añade «Comentarios» con el número de pendientes; al resto, no', () => {
    const write = buildPanelNav(ALL, { comments: { pending: 3 } }).main[1]!.nodes
    expect(labels(write)).toEqual([
      'Guías de misiones',
      'Logros',
      'Metalogros',
      'Guías de Dofus',
      'Checklists',
      'Comentarios',
      'Más páginas',
    ])
    expect(link(write, 'Comentarios')).toMatchObject({
      path: '/comentarios',
      icon: 'chat',
      badge: 3,
    })
    // Sin pendientes no hay número.
    const none = buildPanelNav(ALL, { comments: { pending: 0 } }).main[1]!.nodes
    expect(link(none, 'Comentarios')).not.toHaveProperty('badge')

    expect(labels(buildPanelNav(ALL).main[1]!.nodes)).not.toContain('Comentarios')
    // Quien modera llega a la vista aunque no vea ninguna colección.
    expect(labels(buildPanelNav([], { comments: { pending: 0 } }).main[1]!.nodes)).toEqual([
      'Comentarios',
    ])
  })

  it('no se pierde nada: lo que el menú no conoce sale en «Otros»', () => {
    const nav = buildPanelNav([
      ...ALL,
      collection('badges', 'Insignias'),
      global('banner', 'Cartel'),
    ])

    const other = nav.main.find((section) => section.label === 'Otros')!
    expect(other).toBeDefined()
    expect(nav.main.at(-1)).toBe(other)
    expect(other.nodes).toEqual([
      expect.objectContaining({ label: 'Insignias', path: '/collections/badges' }),
      expect.objectContaining({ label: 'Cartel', path: '/globals/banner' }),
    ])
  })

  it('solo enseña lo que la cuenta puede leer: sin entidades, ni grupos ni pliegues vacíos', () => {
    const editor = ALL.filter(
      (entity) => !['users', 'redirects', 'quests', 'ads'].includes(entity.slug),
    )
    const nav = buildPanelNav(editor)

    expect(nav.main.map((section) => section.label)).toEqual([undefined, 'Escribir', 'Recursos'])
    expect(labels(fold(nav.footer, 'Ajustes')!.items)).toEqual([
      'Ajustes del sitio',
      'Portada e índices',
      'Navegación',
      'Testers de la beta',
    ])
    expect(labels(fold(nav.main[2]!.nodes, 'Datos del juego')!.items)).not.toContain('Misiones')

    const bare = buildPanelNav([collection('quest-guides', 'Guías de misiones')])
    expect(bare.main.map((section) => section.label)).toEqual([undefined, 'Escribir'])
    expect(labels(bare.main[1]!.nodes)).toEqual(['Guías de misiones'])
    // Sin ajustes a la vista el pie conserva la guía, que no depende de ningún permiso.
    expect(labels(bare.footer)).toEqual(['Guía del panel'])
  })
})

describe('la guía del panel', () => {
  it('el menú enlaza donde está la guía', () => {
    expect(NAV_GUIDE_PATH).toBe(PANEL_GUIDE_PATH)
  })
})

describe('isActivePath', () => {
  const admin = '/admin'

  it('marca la entrada de la página abierta y la de sus documentos, no la de otra con prefijo parecido', () => {
    const href = `${admin}/collections/quest-guides`
    expect(isActivePath(`${admin}/collections/quest-guides`, href)).toBe(true)
    expect(isActivePath(`${admin}/collections/quest-guides/12`, href)).toBe(true)
    expect(isActivePath(`${admin}/collections/quest-guides-extra`, href)).toBe(false)
    expect(isActivePath(`${admin}/collections/achievement-pages`, href)).toBe(false)
  })

  it('«Pendiente» solo está activa en el inicio del panel', () => {
    expect(isActivePath(admin, admin, true)).toBe(true)
    expect(isActivePath(`${admin}/`, admin, true)).toBe(true)
    expect(isActivePath(`${admin}/collections/media`, admin, true)).toBe(false)
  })
})

describe('pickNavEntities', () => {
  const entities = [
    { ...collection('quest-guides', 'Guías'), group: 'Contenido' },
    { ...collection('quests', 'Misiones'), group: 'Datos' },
    { ...collection('secret', 'Secreta'), group: 'Contenido' },
    { ...collection('apart', 'Aparte'), group: false as const },
    { ...global('site-settings', 'Ajustes'), group: 'Ajustes' },
  ]
  const permissions = {
    collections: {
      'quest-guides': { read: true },
      quests: { read: true },
      secret: { read: false },
      apart: { read: true },
    },
    globals: { 'site-settings': { read: true } },
  }

  it('quita lo oculto, lo que la cuenta no puede leer y lo que está fuera del menú', () => {
    const picked = pickNavEntities(entities, {
      visible: { collections: ['quest-guides', 'secret', 'apart'], globals: ['site-settings'] },
      permissions,
    })
    expect(picked.map((entity) => entity.slug)).toEqual(['quest-guides', 'site-settings'])
  })

  it('conserva el orden de la configuración y solo deja kind, slug y label', () => {
    const picked = pickNavEntities(entities, {
      visible: { collections: ['quests', 'quest-guides'], globals: [] },
      permissions,
    })
    expect(picked).toEqual([collection('quest-guides', 'Guías'), collection('quests', 'Misiones')])
  })
})
