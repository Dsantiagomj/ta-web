import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Lockup } from '@/components/brand/Lockup'
import {
  type ChecklistNavItem,
  CLASSES,
  type DofusNavItem,
  DUNGEONS,
  KOFI_URL,
  pageSection,
  SECTIONS,
  SOCIALS,
  TOP_ANCHOR,
  searchIndex,
  section,
} from '@/components/site/nav'
import { KofiFloat } from '@/components/site/Kofi'
import { SiteFooter } from '@/components/site/SiteFooter'
import { ChecklistCards } from '@/components/site/MenuContent'
import { SiteHeader } from '@/components/site/SiteHeader'
import { Well } from '@/components/site/Well'
import { communityPlaces, plannerOpen } from '@/components/site/own-pages'
import { searchNav } from '@/components/site/search'
import { LEGACY_SITE_ORIGIN } from '@/lib/site/legacy'
import { resolveNavigation } from '@/lib/site-copy/navigation'
import { resolveSiteSettings } from '@/lib/site-copy/resolve'

const html = (node: React.ReactNode) => renderToStaticMarkup(node)
/** Unos Dofus como los da la colección de guías de Dofus (loadDofusNav), en su orden. */
const egg = (slug: string) => ({ src: `/media/${slug}.webp`, size: 128 })
const DOFUS: DofusNavItem[] = [
  { name: 'Dofawa', href: '/dofawa', image: egg('dofawa') },
  { name: 'Jyfus', image: egg('jyfus') },
  { name: 'Dofus Ébano', href: '/dofus-ebano', image: egg('dofus-ebano') },
  { name: 'Piñata de Pino', href: '/piata-de-pino', image: egg('pinata') },
  { name: 'Dofus Silvestre' },
]
/** Unas checklists como las da su colección (loadChecklistNav), en su orden. */
const CHECKLISTS: ChecklistNavItem[] = [
  {
    name: 'Dofus Nebuloso',
    slug: 'checklist-nebuloso',
    href: '/checklist-nebuloso',
    description: 'Del Nebuloso, paso a paso.',
    image: egg('nebuloso'),
  },
  {
    name: 'Dofus Silvestre',
    slug: 'checklist-silvestre',
    href: `${LEGACY_SITE_ORIGIN}/checklist-silvestre`,
    legacy: true,
    description: 'Con la guía de Sandglass.',
    image: egg('silvestre'),
  },
  {
    name: 'Almas del Ocre',
    slug: 'lista-ocre',
    href: `${LEGACY_SITE_ORIGIN}/lista-ocre`,
    legacy: true,
  },
  { name: 'Dofus Púrpura', slug: 'checklist-purpura' },
]
/** Los sitios de Comunidad, como los da el entorno (communityPlaces). */
const PLACES = communityPlaces({ MEMBERS_ENABLED: '1', BOARD_ENABLED: '1', TRADES_ENABLED: '1' })
const header = () =>
  html(
    <SiteHeader
      dofus={DOFUS}
      checklists={CHECKLISTS}
      places={PLACES}
      planner={plannerOpen({ MEMBERS_ENABLED: '1' })}
      initialMode="dark"
    />,
  )
const footer = () => html(<SiteFooter year={2026} />)
/** Un trozo de la cabecera: el panel de una sección, o su tarjeta del menú del móvil. */
const part = (markup: string, id: string, end: string) => {
  const from = markup.indexOf(`id="${id}"`)
  expect(from, id).toBeGreaterThan(-1)
  return markup.slice(from, markup.indexOf(end, from))
}
const panelOf = (markup: string, key: string) =>
  part(markup, `menu-${key}`, '</li><li class="site-nav')
const sheetOf = (markup: string, key: string) => part(markup, `sheet-${key}`, 'stile"')
const hrefs = (markup: string) => [...markup.matchAll(/href="([^"]+)"/g)].map((m) => m[1])

/** Los Dofus sin guía publicada: salen apagados y sin enlace. */
const PREPARING = DOFUS.filter((d) => !d.href).map((d) => d.name)
const READY = DOFUS.filter((d) => d.href)

describe('los datos del menú', () => {
  it('las cifras de clases y mazmorras siguen a sus listas; sin ellas, las de hoy', () => {
    // Con «Próximamente» no salen en la cabecera: se abren para ver sus cifras.
    const open = SECTIONS.map(({ soon: _soon, ...sec }) => sec)
    const withCounts = (extra: { classes?: number; dungeons?: number }) =>
      html(
        <SiteHeader
          counts={extra}
          dofus={DOFUS}
          checklists={CHECKLISTS}
          initialMode="dark"
          sections={open}
        />,
      )
    const custom = withCounts({ classes: 18, dungeons: 9 })
    expect(custom).toContain('Las <b>18</b> clases')
    expect(custom).toContain('Las <b>9</b> mazmorras')
    const sheet = withCounts({})
    expect(sheet).toContain(`Las <b>${CLASSES.length}</b> clases`)
    expect(sheet).toContain(`Las <b>${DUNGEONS.length}</b> mazmorras`)
  })

  it('lista las 19 clases y las 8 mazmorras; los Dofus y las checklists llegan de sus colecciones', () => {
    expect(CLASSES).toHaveLength(19)
    expect(DUNGEONS).toHaveLength(8)
  })

  it('las páginas que aún no viven aquí enlazan a la web de siempre, con su slug', () => {
    for (const link of [...CLASSES, ...DUNGEONS])
      expect(link.href).toMatch(new RegExp(`^${LEGACY_SITE_ORIGIN}/[a-z0-9-]+$`))
  })

  it('Dofus lleva al índice de las guías de Dofus de la app', () => {
    expect(SECTIONS.find((s) => s.key === 'dofus')?.href).toBe('/guias-dofus')
  })

  it('Checklists lleva al índice de las checklists de la app, no a la web de Torre', () => {
    expect(SECTIONS.find((s) => s.key === 'checklists')?.href).toBe('/checklists')
  })

  it('cada imagen del juego sale de public/img/game y declara su tamaño', () => {
    for (const link of [
      ...CLASSES,
      { image: SECTIONS.find((s) => s.key === 'checklists')!.icon },
    ]) {
      expect(link.image?.src).toMatch(/^\/img\/game\/[a-z0-9/-]+\.webp$/)
      expect(link.image?.size).toBeGreaterThan(0)
    }
  })

  it('las redes son Twitch, Kick, YouTube y Discord: sin Instagram', () => {
    expect(SOCIALS.map((s) => s.key)).toEqual(['twitch', 'kick', 'youtube', 'discord'])
    expect(JSON.stringify(SOCIALS)).not.toMatch(/instagram/i)
  })

  it('Clases y Mazmorras están por llegar: sin enlace hasta tener sus páginas', () => {
    expect(SECTIONS.filter((s) => s.soon).map((s) => s.key)).toEqual(['clases', 'mazmorras'])
  })

  it('las secciones, en el orden del menú', () => {
    expect(SECTIONS.map((s) => s.key)).toEqual([
      'misiones',
      'dofus',
      'checklists',
      'comunidad',
      'juegos',
      'almanax',
      'clases',
      'mazmorras',
    ])
  })

  it('Comunidad es la única sin página propia: solo reúne sus sitios', () => {
    expect(SECTIONS.filter((s) => !s.href).map((s) => s.key)).toEqual(['comunidad'])
  })

  it('Juegos lleva a los juegos desde la cabecera, el menú del móvil y el pie, sin panel', () => {
    const markup = header()
    const nav = markup.slice(markup.indexOf('class="site-nav"'), markup.indexOf('</nav>'))
    expect(nav).toContain('<a class="np" href="/juegos">')
    const sheet = markup.slice(markup.indexOf('id="site-sheet"'))
    expect(sheet).toContain('<a class="stile__b" href="/juegos">')
    expect(sheet).toContain('Adivina el mapa y adivina el monstruo, con un reto nuevo cada día.')
    expect(footer()).toContain('<a href="/juegos"')
  })

  it('Almanax lleva a su página desde la cabecera, el menú del móvil y el pie, sin panel', () => {
    const markup = header()
    const nav = markup.slice(markup.indexOf('class="site-nav"'), markup.indexOf('</nav>'))
    expect(nav).toContain('<a class="np" href="/almanax">')
    const sheet = markup.slice(markup.indexOf('id="site-sheet"'))
    expect(sheet).toContain('<a class="stile__b" href="/almanax">')
    expect(sheet).toContain('El bonus y la ofrenda de hoy y de los próximos días.')
    // Una vez sola: antes era un enlace fijo del pie.
    expect(footer().split('href="/almanax"')).toHaveLength(2)
  })

  it('Misiones lleva al índice de metalogros de la app, no a la web de Torre', () => {
    // La portada enlaza su bloque de misiones con esta misma dirección.
    expect(SECTIONS.find((s) => s.key === 'misiones')?.href).toBe('/metalogros')
  })
})

describe('el botón de cuenta (AUTH-10, OPS-3)', () => {
  const withAccounts = (accounts?: 'off' | 'beta' | 'on') =>
    html(
      <SiteHeader dofus={DOFUS} checklists={CHECKLISTS} initialMode="dark" accounts={accounts} />,
    )

  it('con las cuentas apagadas no sale: ni «Entrar» ni enlace a /entrar', () => {
    expect(header()).not.toContain('href="/entrar"')
    expect(withAccounts('off')).not.toContain('href="/entrar"')
  })

  it('encendidas para todos, el servidor pinta «Entrar» entre el modo y el menú, igual para todos', () => {
    const markup = withAccounts('on')
    const signIn = markup.indexOf('href="/entrar"')
    expect(signIn).toBeGreaterThan(-1)
    expect(signIn).toBeGreaterThan(markup.indexOf('mode-switch'))
    expect(signIn).toBeLessThan(markup.indexOf('burger'))
  })

  it('en la beta el servidor no pinta ninguna entrada: ni visitantes ni buscadores ven /entrar', () => {
    const markup = withAccounts('beta')
    expect(markup).not.toContain('href="/entrar"')
    expect(markup).not.toContain('acct-in')
  })
})

describe('la búsqueda del menú', () => {
  const index = searchIndex(DOFUS, CHECKLISTS)

  it('indexa las secciones con página, los Dofus con guía publicada y las checklists con enlace', () => {
    expect(index).toHaveLength(5 + READY.length + 3)
    const checklists = index.filter((e) => e.type === 'checklist')
    expect(checklists.map((e) => e.href)).toEqual(CHECKLISTS.slice(0, 3).map((c) => c.href))
    expect(index.map((e) => e.type)).not.toContain('clase')
    expect(index.map((e) => e.type)).not.toContain('mazmorra')
    // El checklist del Silvestre sí se encuentra; su Dofus, aún sin guía, no.
    const dofus = index.filter((e) => e.type === 'dofus').map((e) => e.name)
    for (const name of PREPARING) expect(dofus).not.toContain(name)
    // Comunidad no tiene página: se buscan sus sitios, que llegan con las páginas propias.
    for (const name of ['Clases', 'Mazmorras', 'Comunidad'])
      expect(index.map((e) => e.name)).not.toContain(name)
  })

  it('no distingue tildes ni mayúsculas y agrupa por tipo', () => {
    const groups = searchNav(index, 'ebano')
    expect(groups.map((g) => g.type)).toEqual(['dofus'])
    expect(groups[0].items.map((i) => i.name)).toEqual(['Dofus Ébano'])
    expect(searchNav(index, 'PIÑATA')[0].items[0].name).toBe('Piñata de Pino')
    expect(searchNav(index, 'zurcarak')).toEqual([])
  })

  it('sin texto no devuelve nada', () => {
    expect(searchNav(index, '   ')).toEqual([])
  })
})

describe('Lockup', () => {
  it('es un enlace a la portada con el emblema y el nombre en dos líneas', () => {
    const markup = html(<Lockup />)
    expect(markup).toMatch(/^<a [^>]*href="\/"/)
    expect(markup).toContain('data-variant="full"')
    expect(markup).toContain(
      '<span class="lockup__top">Torrente</span> <span class="lockup__acc">Arcano</span>',
    )
  })
})

describe('SiteHeader', () => {
  it('pinta la marca, el menú principal y las acciones', () => {
    const markup = header()
    expect(markup).toContain('<header class="site-hdr"')
    expect(markup).toContain('aria-label="Principal"')
    expect(markup).toContain('class="mode-switch"')
    expect(markup).toContain('<kbd>Ctrl K</kbd>')
    expect(markup).toContain('aria-label="Buscar (Ctrl K)"')
    // Aún no hay cuentas de miembro: no hay botón Entrar que no lleve a ninguna parte.
    expect(markup).not.toContain('Entrar')
  })

  it('un desplegable por sección menos Juegos y Almanax; Clases y Mazmorras no salen en la cabecera', () => {
    const markup = header()
    const buttons = [...markup.matchAll(/aria-controls="(menu-[a-z]+)"/g)].map((m) => m[1])
    expect(buttons).toEqual(['menu-misiones', 'menu-dofus', 'menu-checklists', 'menu-comunidad'])
    for (const id of buttons) expect(markup).toMatch(new RegExp(`id="${id}"[^>]*hidden`))
    const nav = markup.slice(markup.indexOf('aria-label="Principal"'), markup.indexOf('</nav>'))
    for (const name of ['Clases', 'Mazmorras']) expect(nav).not.toContain(name)
    expect(nav).not.toContain('np--soon')
    expect(nav).not.toContain('Próximamente')
  })

  it('cada elemento del menú dice su sección, para pintar la de la página en su color', () => {
    const nav = header().slice(0, header().indexOf('</nav>'))
    const items = [...nav.matchAll(/<li class="site-nav__item" data-section="([a-z]+)"/g)]
    expect(items.map((m) => m[1])).toEqual([
      'misiones',
      'dofus',
      'checklists',
      'comunidad',
      'juegos',
      'almanax',
    ])
  })

  it('una página marca su sección en su <main> con pageSection', () => {
    expect(html(<main {...pageSection('dofus')} />)).toBe('<main data-section="dofus"></main>')
  })

  it('nada de la cabecera enlaza a las clases ni a las mazmorras', () => {
    const markup = header()
    for (const link of [...CLASSES, ...DUNGEONS]) expect(markup).not.toContain(link.href)
    expect(markup).not.toContain('id="menu-clases"')
    expect(markup).not.toContain('id="sheet-clases"')
    expect(markup).not.toContain('Ver las 19 clases')
    expect(markup).not.toContain('Ir a la Crocantería')
  })

  it('el panel de Dofus: los Dofus de la colección, en su orden, el planificador y todas las guías', () => {
    const panel = panelOf(header(), 'dofus')
    for (const d of READY) expect(panel).toContain(`href="${d.href}"`)
    const order = DOFUS.map((d) => panel.indexOf(`<span>${d.name}</span>`))
    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(panel).toContain('Todos los Dofus')
    expect(panel).toMatch(/<a class="feat" href="\/planificador">/)
    expect(panel).toContain('Elige varios Dofus y sale una sola ruta.')
    expect(panel).toContain(
      '<a class="all-link" href="/guias-dofus">Ver todas las guías de Dofus<svg',
    )
    // Las checklists tienen su botón.
    expect(panel).not.toContain('checklist')
    // Torre suma Dofus con el tiempo: ningún texto los cuenta.
    expect(panel).not.toMatch(/\b(19|21|30) (guías|Dofus)/)
  })

  it.each([
    ['apagadas', {}, false],
    ['en beta', { MEMBERS_ENABLED: '1', MEMBERS_BETA: '1' }, false],
    ['abiertas a todos', { MEMBERS_ENABLED: '1' }, true],
  ])('con las cuentas %s, el Planificador del panel y del móvil de Dofus', (_, env, shown) => {
    const markup = html(
      <SiteHeader
        dofus={DOFUS}
        checklists={CHECKLISTS}
        planner={plannerOpen(env)}
        initialMode="dark"
      />,
    )
    for (const box of [panelOf(markup, 'dofus'), sheetOf(markup, 'dofus')]) {
      expect(hrefs(box).includes('/planificador')).toBe(shown)
      expect(box.includes('Planificador')).toBe(shown)
      // Las guías se enlazan siempre.
      expect(hrefs(box)).toContain('/guias-dofus')
    }
  })

  it('el panel y el móvil de Checklists: las tres primeras de Torre y «Ver todas las checklists»', () => {
    const markup = header()
    for (const box of [panelOf(markup, 'checklists'), sheetOf(markup, 'checklists')]) {
      const order = CHECKLISTS.slice(0, 3).map((c) =>
        box.indexOf(`<span class="chk__t">${c.name}</span>`),
      )
      expect(order.every((i) => i > 0)).toBe(true)
      expect(order).toEqual([...order].sort((a, b) => a - b))
      // La cuarta solo está en el índice, tras «Ver todas las checklists».
      expect(box).not.toContain('Dofus Púrpura')
      expect(box).toContain('href="/checklist-nebuloso"')
      expect(box).toContain('<a class="all-link" href="/checklists">Ver todas las checklists<svg')
      // Ninguna frase cuenta pasos ni checklists.
      expect(box).not.toMatch(/\d+ (pasos|almas|checklists)/)
    }
    // Lo que ya vive aquí no lleva a la web de siempre; el índice tampoco.
    expect(markup).not.toContain(`${LEGACY_SITE_ORIGIN}/checklist-nebuloso`)
    expect(markup).not.toContain(`${LEGACY_SITE_ORIGIN}/checklists`)
  })

  it('una checklist En preparación avisa de que abre la web anterior; sin enlace, sale apagada', () => {
    const panel = panelOf(
      html(<SiteHeader dofus={DOFUS} checklists={CHECKLISTS.slice(2)} initialMode="dark" />),
      'checklists',
    )
    expect(panel).toMatch(
      new RegExp(
        `<a (?:class="[^"]*" )?href="${LEGACY_SITE_ORIGIN}/lista-ocre">.*?Almas del Ocre</span><span class="sr-only"> \\(en preparación: se abre en la web anterior\\)</span>`,
      ),
    )
    expect(panel).toMatch(
      /<span class="(?:[^"]* )?chk__off" aria-disabled="true">.*?Dofus Púrpura<\/span><span class="sr-only"> \(en preparación\)<\/span>/,
    )
  })

  it('sin checklists que listar, su panel y su tarjeta solo enlazan el índice', () => {
    const markup = html(<SiteHeader dofus={DOFUS} checklists={[]} initialMode="dark" />)
    for (const box of [panelOf(markup, 'checklists'), sheetOf(markup, 'checklists')]) {
      expect(box).not.toContain('class="chk"')
      expect(hrefs(box)).toEqual(['/checklists'])
    }
  })

  it('Comunidad reúne el Tablero, el Intercambio de almas y el Discord de Torre', () => {
    const socials = resolveSiteSettings({
      socials: { discord: { url: 'https://discord.gg/otro' } },
    }).socials
    const markup = html(
      <SiteHeader
        dofus={DOFUS}
        checklists={CHECKLISTS}
        places={PLACES}
        socials={socials}
        initialMode="dark"
      />,
    )
    for (const box of [panelOf(markup, 'comunidad'), sheetOf(markup, 'comunidad')]) {
      expect(hrefs(box)).toEqual(['/tablero', '/intercambios', 'https://discord.gg/otro'])
      for (const text of [
        'Encuentra gente para una mazmorra, una misión o un paso.',
        'Cambia los archimonstruos y jefes que te sobran.',
        'Pregunta, comparte y juega con la comunidad.',
      ])
        expect(box).toContain(text)
      expect(box).toMatch(/target="_blank" rel="noopener".*\(se abre en otra pestaña\)/)
    }
  })

  it('lo que está apagado en este entorno no se enlaza: en Comunidad queda el Discord', () => {
    expect(communityPlaces({})).toEqual([])
    expect(
      communityPlaces({ MEMBERS_ENABLED: '1', BOARD_ENABLED: '1' }).map((p) => p.href),
    ).toEqual(['/tablero'])
    // En la beta el servidor no pinta nada de las cuentas: el menú es igual para todos.
    const beta = { MEMBERS_ENABLED: '1', MEMBERS_BETA: '1', BOARD_ENABLED: '1' }
    expect(communityPlaces(beta)).toEqual([])
    expect(plannerOpen(beta)).toBe(false)
    expect(plannerOpen({ MEMBERS_ENABLED: '1' })).toBe(true)
    const markup = html(<SiteHeader dofus={DOFUS} checklists={CHECKLISTS} initialMode="dark" />)
    expect(hrefs(panelOf(markup, 'comunidad'))).toEqual([SOCIALS.at(-1)!.href])
  })

  it('cada fila de checklist lleva su slug como clave, no el nombre', () => {
    const twins: ChecklistNavItem[] = [
      { name: 'Dofus Ocre', slug: 'lista-ocre', href: '/lista-ocre' },
      { name: 'Dofus Ocre', slug: 'checklist-ocre', href: '/checklist-ocre' },
    ]
    const list = ChecklistCards({ checklists: twins }) as React.ReactElement<{
      children: React.ReactElement[]
    }>
    expect(list.props.children.map((row) => row.key)).toEqual(['lista-ocre', 'checklist-ocre'])
  })

  it('los Dofus en preparación salen sin enlace, apagados y avisados', () => {
    const markup = header()
    const panel = panelOf(markup, 'dofus')
    for (const name of PREPARING) {
      expect(panel).toMatch(
        new RegExp(
          `<span class="egg-soon" aria-disabled="true">(<img[^>]*>|<span class="egg-none" aria-hidden="true"></span>)<span>${name}</span><span class="sr-only"> \\(en preparación\\)</span></span>`,
        ),
      )
    }
    expect(panel).not.toContain('href="/jyfus"')
  })

  it('cada sección lleva su frase, sin cifras', () => {
    const markup = header()
    for (const sec of SECTIONS.filter((s) => !s.soon)) {
      expect(sec.description, sec.key).toMatch(/^[A-ZÁ][^\d]+\.$/)
      // En su ficha del panel (las que lo tienen) y en el menú del móvil.
      expect(markup).toContain(`<span class="stile__d">${sec.description}</span>`)
    }
    expect(markup).toContain('<p class="panel__d">Todas las misiones, ordenadas por logro.</p>')
  })

  it('el panel de Misiones tiene Buscar y un solo «Ver todo», hacia /metalogros', () => {
    const markup = header()
    const panel = markup.slice(
      markup.indexOf('id="menu-misiones"'),
      markup.indexOf('id="menu-dofus"'),
    )
    expect(panel).not.toContain('Todos los metalogros')
    expect(panel).not.toContain('Todos los logros')
    expect(panel.match(/Ver todo/g)).toHaveLength(1)
    expect(hrefs(panel)).toEqual(['/metalogros'])
  })

  it('ningún enlace de misiones o logros sale de la app, ni en el panel ni en el móvil', () => {
    const markup = header()
    const panel = markup.slice(
      markup.indexOf('id="menu-misiones"'),
      markup.indexOf('id="menu-dofus"'),
    )
    const sheet = markup.slice(
      markup.indexOf('id="sheet-misiones"'),
      markup.indexOf('id="sheet-dofus"'),
    )
    const links = [
      SECTIONS.find((s) => s.key === 'misiones')!.href,
      ...hrefs(panel),
      ...hrefs(sheet),
    ]
    expect(links.length).toBeGreaterThan(2)
    for (const href of links) expect(href).toMatch(/^\/(?!\/)/)
    expect(sheet.match(/Ver todo/g)).toHaveLength(1)
  })

  it('el menú del móvil es un diálogo aparte con las mismas secciones', () => {
    const markup = header()
    expect(markup).toContain('aria-controls="site-sheet"')
    expect(markup).toMatch(/<dialog [^>]*id="site-sheet"/)
    for (const sec of SECTIONS.filter((s) => !s.soon))
      expect(markup).toContain(`<span class="stile__t">${sec.title}</span>`)
  })

  it('en el móvil, Clases y Mazmorras («Próximamente») tampoco salen', () => {
    const markup = header()
    const sheet = markup.slice(markup.indexOf('id="site-sheet"'))
    expect(sheet).not.toContain('stile__b--soon')
    for (const name of ['Clases', 'Mazmorras']) expect(sheet).not.toContain(name)
    expect(sheet).not.toContain('Próximamente')
    expect(sheet).toContain(
      '<a class="dofus-actions__guides" href="/guias-dofus">Ver todas las guías de Dofus</a>',
    )
    expect(sheet).toContain('Las guías de cada Dofus y la ruta para conseguirlos.')
    expect(sheet).not.toMatch(/\b(19|21|30) (guías|Dofus)/)
  })

  it('enlaza el salto al contenido', () => {
    expect(header()).toContain('href="#contenido"')
  })

  it('el panel de Misiones abre la búsqueda de misiones', () => {
    const markup = header()
    const panel = markup.slice(
      markup.indexOf('id="menu-misiones"'),
      markup.indexOf('id="menu-dofus"'),
    )
    expect(panel).toContain('Buscar una misión')
    expect(panel).toContain('data-open-search')
  })
})

describe('Well', () => {
  it('pinta el icono a su tamaño en rem, para crecer con la fuente raíz', () => {
    const markup = html(<Well image={{ src: '/img/a.webp', size: 64 }} size={36} />)
    expect(markup).toContain('width="36" height="36"')
    expect(markup).toContain('style="--icon:2.25rem"')
    // Un archivo más pequeño que el hueco se queda en su tamaño, también con la raíz al
    // 110 %: nunca se amplía.
    expect(html(<Well image={{ src: '/img/b.webp', size: 24 }} size={36} />)).toContain(
      'style="--icon:min(1.5rem, 24px)"',
    )
  })
})

describe('SiteFooter', () => {
  const full = (props: Partial<Parameters<typeof SiteFooter>[0]> = {}) =>
    html(<SiteFooter year={2026} planner places={PLACES} {...props} />)
  /** Las cartas de la mano: [enlace, nombre]. */
  const cards = (markup: string) =>
    [...markup.matchAll(/<li class="hand__card"[^>]*><a href="([^"]+)".*?<b>(.*?)<\/b>/g)].map(
      ([, href, name]) => [href, name],
    )

  it('pinta la mano, a Torre, el Discord, el Ko-fi y la banda legal', () => {
    const markup = footer()
    expect(markup).toContain('¿A dónde vas ahora?')
    expect(markup).toContain('Juega a Dofus en directo y escribe todas las guías de esta web.')
    expect(markup).toContain('Únete al Discord')
    expect(markup).toContain('Apoya en Ko-fi')
    for (const handle of ['torrentearcano', 'torretv', '@TorrenteArcano'])
      expect(markup).toContain(handle)
    expect(markup).toContain('Aviso legal')
    expect(markup).toContain('Política de cookies')
    expect(markup).toContain('Política de privacidad')
    expect(markup).toContain('© 2026 Torrente Arcano')
    expect(markup).toContain('no está afiliada ni asociada con Ankama')
  })

  it('una carta por cada sitio abierto, con su nombre y su frase', () => {
    const markup = full()
    expect(cards(markup)).toEqual([
      ['/metalogros', 'Misiones y logros'],
      ['/guias-dofus', 'Dofus'],
      ['/checklists', 'Checklists'],
      ['/almanax', 'Almanax'],
      ['/planificador', 'Planificador'],
      ['/juegos', 'Juegos'],
      ['/tablero', 'Tablero'],
      ['/intercambios', 'Intercambio de almas'],
      ['/#t-overlay', 'Encima del juego'],
      ['/#t-import', 'Importar desde Dofus'],
    ])
    for (const text of ['Zona por zona.', 'La ofrenda de hoy.', 'Tus misiones, desde una captura.'])
      expect(markup).toContain(`<small>${text}</small>`)
  })

  it('con las cuentas apagadas no hay cartas de lo que las necesita', () => {
    expect(cards(footer()).map(([href]) => href)).toEqual([
      '/metalogros',
      '/guias-dofus',
      '/checklists',
      '/almanax',
      '/juegos',
    ])
  })

  it('sigue a «Navegación»: el nombre de Torre, y sin las secciones que oculta o que faltan', () => {
    const sections = SECTIONS.filter((s) => !['juegos', 'comunidad'].includes(s.key)).map((s) =>
      s.key === 'dofus' ? { ...s, title: 'Los Dofus' } : s,
    )
    const shown = cards(full({ sections }))
    expect(shown).toContainEqual(['/guias-dofus', 'Los Dofus'])
    for (const href of ['/juegos', '/tablero', '/intercambios'])
      expect(shown.map(([each]) => each)).not.toContain(href)
    const soon = SECTIONS.map((s) => (s.key === 'almanax' ? { ...s, soon: true as const } : s))
    expect(cards(full({ sections: soon })).map(([href]) => href)).not.toContain('/almanax')
  })

  it('sin ninguna carta no queda el título solo', () => {
    const markup = html(<SiteFooter year={2026} sections={[]} />)
    expect(markup).not.toContain('¿A dónde vas ahora?')
    expect(markup).toContain('Únete al Discord')
  })

  it('cada carta dice qué paisaje abre, que no se pide hasta señalarla', () => {
    const markup = full()
    const lands = [...markup.matchAll(/data-land="([^"]+)"/g)].map(([, src]) => src)
    expect(lands).toHaveLength(10)
    expect(new Set(lands).size).toBe(10)
    for (const src of lands) expect(markup).not.toContain(` src="${src}"`)
  })

  it('todas las imágenes del pie son diferidas', () => {
    const images = [...full().matchAll(/<img [^>]*src="[^>]*>/g)].map(([tag]) => tag)
    expect(images.length).toBeGreaterThan(10)
    for (const tag of images) expect(tag).toContain('loading="lazy"')
  })

  it('Clases y Mazmorras no salen hasta que tengan páginas', () => {
    const markup = footer()
    for (const s of SECTIONS.filter((s) => s.soon)) {
      expect(markup).not.toContain(s.title)
      expect(markup).not.toContain(`href="${s.href}"`)
    }
    expect(markup).not.toContain('Próximamente')
  })

  it('Premium y las novedades se enlazan una vez, aunque Torre oculte las secciones', () => {
    for (const markup of [footer(), html(<SiteFooter year={2026} sections={[]} />)])
      for (const link of ['href="/premium">Premium<', 'href="/novedades">Novedades<'])
        expect(markup.split(link)).toHaveLength(2)
  })

  it('Checklists lleva al índice de la app, no a la web de siempre', () => {
    const markup = footer()
    expect(markup).toContain('<a href="/checklists"')
    expect(markup).not.toContain(`${LEGACY_SITE_ORIGIN}/checklists`)
  })

  it('«Volver arriba» lleva al principio de la página, no a un ancla vacía', () => {
    const markup = footer()
    expect(markup).toContain(`href="#${TOP_ANCHOR}"`)
    expect(markup).not.toContain('href="#"')
  })

  it('no repite ningún enlace y no enlaza Instagram', () => {
    const links = hrefs(full()).filter((h) => h !== '/')
    expect(new Set(links).size).toBe(links.length)
    expect(footer()).not.toMatch(/instagram/i)
  })
})

describe('de dónde salen los datos del juego', () => {
  it('el pie nombra y enlaza a dofusdude', () => {
    expect(footer()).toMatch(
      /Datos e iconos del juego, a través de <a href="https:\/\/github\.com\/dofusdude"[^>]*>dofusdude/,
    )
  })
})

// Ajustes del sitio (src/globals/SiteSettings.ts): lo que Torre escribe en el panel sale en el pie.
describe('SiteFooter con los Ajustes del sitio', () => {
  const settings = resolveSiteSettings({
    name: 'Torre Arcana',
    footer: { bio: 'Otra frase de Torre.', disclaimer: 'Otro aviso.', kofiTitle: 'Invítame' },
    socials: {
      kick: { url: 'https://kick.com/otro', handle: 'otro' },
      kofi: { url: 'https://ko-fi.com/otro' },
    },
  })
  const markup = html(<SiteFooter year={2026} settings={settings} />)

  it('pinta sus textos, su nombre y sus enlaces', () => {
    expect(markup).toContain('Otra frase de Torre.')
    expect(markup).toContain('Otro aviso.')
    expect(markup).toContain('Invítame')
    expect(markup).toContain('© 2026 Torre Arcana')
    expect(markup).toContain('href="https://kick.com/otro"')
    expect(markup).toContain('<small>otro</small>')
    expect(markup).toContain('href="https://ko-fi.com/otro"')
    expect(markup).not.toContain('torretv')
  })

  it('sin ajustes, el mismo pie que antes', () => {
    expect(html(<SiteFooter year={2026} settings={resolveSiteSettings(null)} />)).toBe(footer())
  })

  it('el menú del móvil enlaza las mismas redes', () => {
    const sheet = html(
      <SiteHeader
        dofus={DOFUS}
        checklists={CHECKLISTS}
        initialMode="dark"
        socials={settings.socials}
      />,
    )
    expect(sheet).toContain('href="https://kick.com/otro"')
    expect(sheet).toContain('href="https://ko-fi.com/otro"')
    expect(sheet).not.toContain('https://kick.com/torretv')
  })
})

describe('la navegación de Torre (global Navegación)', () => {
  const row = (key: string, extra: Record<string, unknown> = {}) => ({ id: key, key, ...extra })
  const nav = resolveNavigation({
    sections: [
      row('dofus'),
      row('misiones', { label: 'Guías', title: 'Todas las guías', description: 'Paso a paso.' }),
      row('checklists'),
      row('clases', { visible: false }),
      row('mazmorras', { soon: false, description: 'Las de siempre.' }),
    ],
  })
  const featured = [
    { src: '/media/a.webp', size: 128 },
    { src: '/media/b.webp', size: 128 },
    { src: '/media/c.webp', size: 128 },
  ]
  const custom = () =>
    html(
      <SiteHeader
        dofus={DOFUS}
        checklists={CHECKLISTS}
        planner
        initialMode="dark"
        sections={nav.sections}
        featured={featured}
      />,
    )

  it('sin «Próximamente», Clases y Mazmorras enlazan su sección y cuentan sus listas', () => {
    const open = resolveNavigation({
      sections: [row('clases', { soon: false }), row('mazmorras', { soon: false })],
    })
    const markup = html(
      <SiteHeader
        counts={{ classes: 18, dungeons: 9 }}
        dofus={DOFUS}
        checklists={CHECKLISTS}
        initialMode="dark"
        sections={open.sections}
        featured={open.featured}
      />,
    )
    expect(markup).not.toContain('class="np np--soon"')
    expect(markup).toContain(`href="${LEGACY_SITE_ORIGIN}/clases-1"`)
    expect(markup).toContain(`href="${LEGACY_SITE_ORIGIN}/mazmorra-crunchidor"`)
    expect(markup).toContain('Las <b>18</b> clases')
    expect(markup).toContain('Las <b>9</b> mazmorras')
  })

  it('sin navegación guardada, la misma cabecera y el mismo pie que antes', () => {
    const none = resolveNavigation(null)
    expect(
      html(
        <SiteHeader
          dofus={DOFUS}
          checklists={CHECKLISTS}
          places={PLACES}
          planner
          initialMode="dark"
          sections={none.sections}
          featured={none.featured}
        />,
      ),
    ).toBe(header())
    expect(html(<SiteFooter year={2026} sections={none.sections} />)).toBe(footer())
  })

  it('la cabecera sigue su orden, sus nombres y quita lo oculto', () => {
    const markup = custom()
    const nav = markup.slice(markup.indexOf('class="site-nav"'), markup.indexOf('</nav>'))
    expect(nav.indexOf('aria-controls="menu-dofus"')).toBeLessThan(
      nav.indexOf('aria-controls="menu-misiones"'),
    )
    expect(nav).toContain('Guías<svg')
    expect(markup).not.toContain('Clases')
    expect(markup).toContain('Todas las guías')
    expect(markup).toContain('Paso a paso.')
  })

  it('una sección sin «Próximamente» y sin panel enlaza a su página', () => {
    const markup = custom()
    const mazmorras = section('mazmorras')
    const nav = markup.slice(markup.indexOf('class="site-nav"'), markup.indexOf('</nav>'))
    expect(nav).toContain(`<a class="np" href="${mazmorras.href}">`)
    const sheet = markup.slice(markup.indexOf('id="site-sheet"'))
    expect(sheet).toContain(`<a class="stile__b" href="${mazmorras.href}">`)
    expect(sheet).toContain('Las de siempre.')
    expect(markup).not.toContain('Mazmorras <span class="soon">')
  })

  it('en el móvil llega abierta Comunidad; sin ella, la primera sección con panel', () => {
    const expanded = (sections: typeof SECTIONS) => {
      const markup = html(
        <SiteHeader dofus={DOFUS} checklists={CHECKLISTS} initialMode="dark" sections={sections} />,
      )
      return [...markup.matchAll(/aria-expanded="true" aria-controls="(sheet-[a-z]+)"/g)].map(
        (m) => m[1],
      )
    }
    expect(expanded(nav.sections)).toEqual(['sheet-comunidad'])
    expect(expanded(nav.sections.filter((s) => s.key !== 'comunidad'))).toEqual(['sheet-dofus'])
  })

  it('la tarjeta del Planificador pinta los tres huevos elegidos', () => {
    const markup = custom()
    const art = markup.slice(markup.indexOf('feat__art'), markup.indexOf('feat__t'))
    expect([...art.matchAll(/src="([^"]+)"/g)].map((m) => m[1])).toEqual(
      featured.map((egg) => egg.src),
    )
  })

  it.each([
    ['oculta', { visible: false }],
    ['«Próximamente»', { soon: true }],
  ])('Checklists %s no sale ni en la cabecera ni en el móvil', (_, extra) => {
    const hidden = resolveNavigation({
      sections: [row('misiones'), row('dofus'), row('checklists', extra)],
    })
    const markup = html(
      <SiteHeader
        dofus={DOFUS}
        checklists={CHECKLISTS}
        initialMode="dark"
        sections={hidden.sections}
        featured={hidden.featured}
      />,
    )
    expect(markup).toContain('href="/dofawa"')
    expect(markup).not.toContain('menu-checklists')
    expect(markup).not.toContain('sheet-checklists')
    expect(markup).not.toContain('href="/checklist-nebuloso"')
    expect(markup).not.toContain(`href="${section('checklists').href}"`)
  })

  it('el pie y la búsqueda siguen la misma navegación', () => {
    const markup = html(<SiteFooter year={2026} sections={nav.sections} />)
    const names = [...markup.matchAll(/<b>(.*?)<\/b> <small>/g)].map(([, name]) => name)
    expect(names.slice(0, 6)).toEqual([
      'Dofus',
      'Todas las guías',
      'Checklists',
      'Mazmorras',
      'Almanax',
      'Juegos',
    ])
    expect(names).not.toContain('Clases')
    expect(hrefs(markup)).toContain(section('mazmorras').href)
    const sections = searchIndex([], [], [], nav.sections).filter((e) => e.type === 'seccion')
    // Comunidad no tiene página: no se busca.
    expect(sections.map((e) => e.name)).toEqual([
      'Dofus',
      'Todas las guías',
      'Checklists',
      'Mazmorras',
      'Juegos',
      'Almanax',
    ])
  })
})

// El Ko-fi de Torre ya no va en la cabecera (DESIGN.md, Layout: Ko-fi): quedan el flotante y
// el del pie, y el enlace entre las redes del menú del móvil.
describe('el Ko-fi y la cabecera', () => {
  it('la barra no lleva el botón del Ko-fi', () => {
    const bar = header().slice(0, header().indexOf('id="site-sheet"'))
    expect(bar).not.toContain('hkofi')
    expect(bar).not.toContain('ko-fi.com')
    expect(bar).not.toContain('Apoya a Torre en Ko-fi')
  })

  it('el menú del móvil sigue enlazando el Ko-fi de «Ajustes del sitio»', () => {
    const settings = resolveSiteSettings({ socials: { kofi: { url: 'https://ko-fi.com/otro' } } })
    const markup = html(
      <SiteHeader
        dofus={DOFUS}
        checklists={CHECKLISTS}
        initialMode="dark"
        socials={settings.socials}
      />,
    )
    const sheet = markup.slice(markup.indexOf('id="site-sheet"'))
    expect(sheet).toContain('href="https://ko-fi.com/otro"')
  })
})

// Apariencia: el tema y el modo viven en un solo desplegable, con un engranaje por botón.
describe('la cabecera: Apariencia y búsqueda centrada', () => {
  it('el botón es un engranaje con el nombre del tema y del modo, sin borde propio', () => {
    const markup = header()
    expect(markup).toContain('aria-label="Apariencia: Amakna, modo oscuro"')
    expect(markup).toMatch(/<button[^>]*class="ib tp-btn"/)
    expect(markup).not.toContain('tp-chev')
  })

  it('el interruptor de modo va dentro del desplegable, no suelto en la barra', () => {
    const markup = header()
    const pop = markup.slice(markup.indexOf('class="tp-pop"'))
    expect(pop.indexOf('class="mode-switch"')).toBeGreaterThan(-1)
    expect(markup.indexOf('class="mode-switch"')).toBeGreaterThan(markup.indexOf('class="tp-pop"'))
    expect(markup.match(/class="mode-switch"/g)).toHaveLength(1)
  })

  it('la píldora de búsqueda va en el centro de la barra, entre el menú y las acciones', () => {
    const markup = header()
    const at = (needle: string) => markup.indexOf(needle)
    expect(at('class="site-nav"')).toBeLessThan(at('class="spill"'))
    expect(at('class="spill"')).toBeLessThan(at('class="site-hdr__act"'))
    // El texto largo se ve, pero el nombre accesible sigue siendo «Buscar»: no choca con los
    // botones «Misiones» y «Dofus» del menú.
    expect(markup).toContain(
      '<span>Buscar<span class="spill__hint" aria-hidden="true"> misiones, logros, Dofus</span></span>',
    )
  })
})

describe('el Ko-fi flotante', () => {
  const settings = resolveSiteSettings(null)
  const fab = (url = settings.socials.kofi.url, label = settings.footer.kofiTitle) =>
    html(<KofiFloat url={url} label={label} />)

  it('es un enlace con el título del pie de Torre, en otra pestaña y avisado', () => {
    const markup = fab()
    expect(markup).toMatch(/^<div class="kofi-dock"><a class="kofi-fab"/)
    expect(markup).toContain(`href="${KOFI_URL}"`)
    expect(markup).toContain('target="_blank"')
    expect(markup).toContain('rel="noopener"')
    expect(markup).toContain('<span class="kofi-fab__t">Apoya en Ko-fi</span>')
    expect(markup).toContain('<span class="sr-only"> (se abre en otra pestaña)</span>')
    // El nombre es el texto que se ve: nada de aria-label que lo contradiga.
    expect(markup).not.toContain('aria-label')
  })

  it('lleva la taza decorativa, la misma del pie', () => {
    expect(fab()).toContain('aria-hidden="true"')
    expect(footer()).toContain(fab().match(/<svg[^>]*>.*?<\/svg>/)?.[0])
  })

  it('sigue el enlace y el título de «Ajustes del sitio»', () => {
    const markup = fab('https://ko-fi.com/otro', 'Invítame')
    expect(markup).toContain('href="https://ko-fi.com/otro"')
    expect(markup).toContain('<span class="kofi-fab__t">Invítame</span>')
  })
})
