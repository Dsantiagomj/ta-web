import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { AchievementChain } from '@/components/game/AchievementChain'
import { CoordinatesChip, CoordinatesText, TravelButton } from '@/components/game/Coordinates'
import { FightBlock } from '@/components/game/FightBlock'
import { NextQuestCard } from '@/components/game/NextQuestCard'
import { ItemChip, ItemSlot } from '@/components/game/Item'
import { GAME_ICONS } from '@/components/game/game-icons'
import { IconWell } from '@/components/game/IconWell'
import { QuestFacts } from '@/components/game/QuestFacts'
import { QuestHeader } from '@/components/game/QuestHeader'
import { QuestSteps } from '@/components/game/QuestSteps'
import { TorreTips } from '@/components/game/TorreTips'
import type { QuestHeaderData } from '@/lib/guides/page'
import { VideoFacade } from '@/components/game/VideoFacade'
import { IMAGE_SIZES } from '@/components/ui/image-sizes'

const html = (node: React.ReactNode) => renderToStaticMarkup(node)
const icon = { src: '/img/item-366.webp', width: 96, height: 96 }
const pico = { name: 'Pico de tofu', icon }

describe('Coordenadas', () => {
  it('el chip enseña una chincheta y [x,y], y copia /travel x,y', () => {
    const markup = html(<CoordinatesChip x={7} y={-19} />)
    expect(markup).toContain('data-copy="/travel 7,-19"')
    expect(markup).toContain('[7,-19]')
    // Sin JavaScript es texto; la isla le da el nombre, que empieza por el texto visible.
    expect(markup).toMatch(/^<span /)
    expect(markup).toContain('data-copy-label="[7,-19], copiar /travel 7,-19"')
  })

  it('convierte en chips las coordenadas escritas en la prosa', () => {
    const markup = html(<CoordinatesText>Habla con Luci [3,-17]. Nivel [20].</CoordinatesText>)
    expect(markup.match(/data-copy=/g)).toHaveLength(1)
    expect(markup).toContain('Habla con Luci ')
    expect(markup).toContain('. Nivel [20].')
  })

  it('el botón de inicio dice lo que copia', () => {
    const markup = html(<TravelButton x={7} y={-19} />)
    expect(markup).toContain('data-copy="/travel 7,-19"')
    expect(markup).toContain('Copiar')
    expect(markup).toContain('/travel 7,-19')
  })
})

describe('Objetos', () => {
  it('el chip enseña icono, nombre y cantidad', () => {
    const markup = html(<ItemChip item={pico} quantity={1} />)
    expect(markup).toContain('alt=""')
    expect(markup).toContain('Pico de tofu')
    expect(markup).toContain('× 1')
  })

  it('la casilla se lee «1 × Pico de tofu» y la cifra dibujada es decorativa', () => {
    const markup = html(<ItemSlot item={pico} quantity={1} />)
    expect(markup).toContain('1 × </span>')
    expect(markup).toMatch(/aria-hidden="true"[^>]*>1<\/span>/)
  })

  // Solo el nombre es el botón: su texto visible es el nombre accesible sin «Copiar»
  // (WCAG 2.5.3); su ::after cubre el chip o la casilla, así que el icono también copia.
  const copyName = (name: string) =>
    `<span class="copyname" data-copy="${name}" data-copy-label="Copiar ${name}" data-copy-failed="No se pudo copiar. Busca «${name}» en el juego."><span class="copyname__t">${name}`

  it('el chip copia el nombre del objeto, sin la cantidad', () => {
    const markup = html(<ItemChip item={pico} quantity={1} />)
    expect(markup).toMatch(/^<span class="copyhost /)
    expect(markup).toContain(copyName('Pico de tofu'))
    expect(markup.match(/data-copy=/g)).toHaveLength(1)
  })

  it('la casilla copia el nombre del objeto y sigue siendo un elemento de la lista', () => {
    const markup = html(<ItemSlot item={pico} quantity={1} />)
    expect(markup).toMatch(/^<li class="copyhost /)
    expect(markup).toContain(copyName('Pico de tofu'))
    // La cantidad se sigue leyendo antes del nombre, fuera del botón.
    expect(markup).toContain('<span class="sr-only">1 × </span><span class="copyname"')
  })

  it('el icono de copiar y el de hecho van dentro del nombre, ocultos a los lectores', () => {
    const markup = html(<ItemChip item={pico} quantity={1} />)
    expect(markup.match(/class="copyname__i[^"]*"/g)).toEqual([
      'class="copyname__i"',
      'class="copyname__i copyname__ok"',
    ])
  })

  it('sin icono deja el hueco vacío', () => {
    expect(html(<ItemSlot item={{ name: 'Ojo de arakmutada' }} quantity={1000} />)).not.toContain(
      '<img',
    )
    expect(html(<ItemSlot item={{ name: 'Ojo' }} quantity={1000} />)).toContain('1 000')
  })
})

describe('Combate', () => {
  it('una lista de filas: la imagen del monstruo en su hueco y «1 × Nombre»', () => {
    const markup = html(
      <FightBlock
        monsters={[
          { item: { name: 'Ramán famélico', icon }, quantity: 1 },
          { item: { name: 'Kólerat' }, quantity: 2 },
        ]}
      />,
    )
    expect(markup).toMatch(/^<ul role="list" class="mobs">/)
    expect(markup.match(/<li class="row">/g)).toHaveLength(2)
    expect(markup).toContain('<b>1 ×</b> Ramán famélico')
    expect(markup).toContain('<b>2 ×</b> Kólerat')
    // La imagen es decorativa y nunca se amplía: el archivo es de 96px, el hueco la pinta a 42.
    expect(markup).toContain('src="/img/item-366.webp"')
    expect(markup).toContain('alt=""')
    // Sin imagen, el hueco queda vacío.
    expect(markup).toContain('<span class="well well--mob" aria-hidden="true"></span>')
  })
})

describe('NextQuestCard', () => {
  const card = {
    title: 'El cazador cazado',
    href: '/el-cazador-cazado',
    level: 25,
    npc: 'Kerubim Crepin',
    coordinates: { x: 3, y: -17 },
    art: {
      src: '/img/kerubim-800.webp',
      width: 800,
      height: 575,
      srcSet: [
        { src: '/img/kerubim-480.webp', width: 480 },
        { src: '/img/kerubim-800.webp', width: 800 },
      ],
    },
  }

  it('toda la tarjeta es un enlace: arte, «Siguiente misión», título y quién la da', () => {
    const markup = html(<NextQuestCard card={card} />)
    expect(markup).toMatch(/^<a class="(?:[^"]* )?nextq" href="\/el-cazador-cazado" data-art="">/)
    expect(markup).toContain('<span class="nextq__k">Siguiente misión</span>')
    expect(markup).toContain('<span class="nextq__t">El cazador cazado</span>')
    expect(markup.replace(/<[^>]+>/g, '')).toContain(
      'Nivel 25. Te la da Kerubim Crepin [3,-17] al terminar esta.',
    )
    expect(markup).toContain('<b>25</b>')
    expect(markup).toContain('<b>[3,-17]</b>')
    expect(markup).toContain('src="/img/kerubim-800.webp"')
    expect(markup).toContain(`sizes="${IMAGE_SIZES.card}"`)
    expect(markup).toContain('loading="lazy"')
  })

  it('sin arte, nivel o PNJ, la tarjeta va sin ellos', () => {
    const markup = html(<NextQuestCard card={{ title: 'X', href: '/x' }} />)
    expect(markup).not.toContain('data-art')
    expect(markup).not.toContain('nextq__m')
    expect(markup).not.toContain('<img')
    expect(html(<NextQuestCard card={{ title: 'X', href: '/x', level: 25 }} />)).toContain(
      'Nivel <b>25</b>.</span>',
    )
  })
})

describe('IMAGE_SIZES de la tarjeta', () => {
  it('el arte de la tarjeta: 280px desde 640px; debajo, a lo ancho de la columna', () => {
    expect(IMAGE_SIZES.card).toBe('(min-width: 40rem) 280px, calc(100vw - 32px)')
  })
})

describe('QuestHeader', () => {
  const render = { src: '/img/pnj-derecha.webp', width: 334, height: 720 }
  const left = {
    src: '/img/pnj-izquierda.webp',
    avif: '/img/pnj-izquierda.avif',
    width: 186,
    height: 400,
  }
  const data: QuestHeaderData = {
    meta: {
      zone: 'Astrub',
      level: 20,
      achievement: { position: 2, total: 3 },
    },
    giver: { name: 'Hupe Esse', right: render, left, coordinates: { x: 7, y: -19 } },
    prerequisites: [
      { label: 'Esto hace aguas', href: '/esto-hace-aguas', quest: true },
      { label: 'Nivel mínimo 20', quest: false },
    ],
    needs: { items: [], notes: [{ quantity: 1, label: 'Combate (solo)', combat: true }] },
    rewards: {
      xp: { min: 9800, max: 16380 },
      kamas: 390,
      items: [
        { item: { name: 'Pico de tofu', icon }, quantity: 1 },
        { item: { name: 'Ojo de arakmutada' }, quantity: 1 },
      ],
      notes: [],
    },
  }
  // Las cifras separan los miles con un espacio que no se parte.
  const text = (markup: string) => markup.replace(/<[^>]+>/g, '').replaceAll('\u00a0', ' ')

  it('el título es el h1 y el subtítulo dice zona, nivel y «Misión 2 de 3», sin enlace', () => {
    const markup = html(<QuestHeader title="Seis pies bajo tierra" data={data} />)
    expect(markup).toContain('<h1 class="qhead__title">Seis pies bajo tierra</h1>')
    expect(text(markup)).toContain('Misión de Astrub - Nivel 20 - Misión 2 de 3')
    // El logro lo nombran las migas: ni trofeo ni enlace en el subtítulo.
    expect(markup).not.toContain('/img/game/logro.webp')
    expect(markup).not.toContain('qhead__ach')
  })

  it('sin logro ni zona, el subtítulo solo lleva lo que hay', () => {
    const markup = html(<QuestHeader title="x" data={{ ...data, meta: { level: 20 } }} />)
    expect(text(markup)).toContain('Nivel 20')
    expect(markup).not.toContain('Misión 2 de')
    expect(html(<QuestHeader title="x" data={{ ...data, meta: {} }} />)).not.toContain(
      'qhead__meta',
    )
  })

  it('una misión que se repite lo dice al lado del nivel', () => {
    const header = (repeats?: 'daily' | 'weekly') =>
      html(<QuestHeader title="x" data={{ ...data, meta: { level: 20, repeats } }} />)
    expect(header('daily')).toContain('<span class="qhead__repeat">Diaria</span></p>')
    expect(header('weekly')).toContain('<span class="qhead__repeat">Semanal</span></p>')
    expect(header()).not.toContain('qhead__repeat')
  })

  it('el PNJ, a la derecha del título, mira al texto; su nombre va como texto', () => {
    const markup = html(<QuestHeader title="x" data={data} />)
    expect(markup).toContain('data-giver=""')
    expect(markup).toContain('<source type="image/avif" srcSet="/img/pnj-izquierda.avif"/>')
    expect(markup).toMatch(/<img src="\/img\/pnj-izquierda.webp" width="186" height="400" alt=""/)
    expect(markup).not.toContain('pnj-derecha')
    expect(text(markup)).toContain('Empieza con Hupe Esse')
    expect(markup).toContain('data-copy="/travel 7,-19"')
  })

  it('el render va solo; «Empieza con» el PNJ y su chip van en una línea bajo el subtítulo', () => {
    const markup = html(<QuestHeader title="x" data={data} />)
    expect(markup).not.toContain('<figcaption')
    expect(markup).toMatch(
      /<p class="qhead__meta">.*<\/p><\/div><p class="qhead__start">Empieza con <strong class="giver__name">Hupe Esse<\/strong> <span class="giver__pin"><span class="coord"/,
    )
  })

  it('un PNJ con un solo render lleva ese', () => {
    const { left: _l, ...giver } = data.giver!
    const markup = html(<QuestHeader title="x" data={{ ...data, giver }} />)
    expect(markup).toMatch(/<img src="\/img\/pnj-derecha.webp" width="334" height="720" alt=""/)
  })

  it('la fila de botones: «Encima del juego», «Guardar» y «Buscar gente», vacía para quien no entró', () => {
    const slots = html(
      <QuestHeader
        title="x"
        data={data}
        save={{ id: 7 }}
        overlay={{ slug: 'x' }}
        board={{ slug: 'x' }}
      />,
    )
    expect(slots).toContain(
      '<div class="qhead__acts"><span class="qhead__save" data-overlay-guide="x"></span><span class="qhead__save" data-save-guide="7"></span><span class="qhead__save" data-board-guide="x"></span></div>',
    )
    expect(html(<QuestHeader title="x" data={data} />)).not.toContain('qhead__acts')
  })

  it('sin coordenadas de inicio, la línea lleva solo el PNJ', () => {
    const { coordinates: _c, ...giver } = data.giver!
    const markup = html(<QuestHeader title="x" data={{ ...data, giver }} />)
    expect(markup).toContain('Empieza con <strong class="giver__name">Hupe Esse</strong></p>')
  })

  it('un PNJ sin render: «Empieza con» y su chip, sin columna ni sustituto', () => {
    const { right: _r, left: _l, ...giver } = data.giver!
    const markup = html(<QuestHeader title="x" data={{ ...data, giver }} />)
    expect(markup).not.toContain('data-giver')
    expect(markup).not.toContain('<figure')
    expect(markup).toMatch(
      /<p class="qhead__start">Empieza con <strong class="giver__name">Hupe Esse<\/strong> <span class="giver__pin"><span class="coord"/,
    )
  })

  it('sin PNJ no hay columna ni sustituto', () => {
    const { giver: _giver, ...noGiver } = data
    const markup = html(<QuestHeader title="x" data={noGiver} />)
    expect(markup).not.toContain('data-giver')
    expect(markup).not.toContain('<figure')
  })

  it('las tres columnas con sus títulos, los iconos del juego y el rango de XP', () => {
    const markup = html(<QuestHeader title="x" data={data} />)
    for (const title of ['Prerrequisitos', 'Necesitarás', 'Recompensas']) {
      expect(markup).toMatch(new RegExp(`<h2 id="[^"]+">${title}</h2>`))
    }
    expect(markup).toContain('src="/img/game/mision.webp"')
    expect(markup).toContain('src="/img/game/combate.webp"')
    // La flecha de XP solo existe a 24px: no se amplía.
    expect(markup).toContain('src="/img/game/xp.webp" width="24" height="24"')
    expect(markup).toContain('src="/img/game/kamas.webp" width="34" height="34"')
    expect(text(markup)).toContain('9 800 a 16 380 XP')
    expect(text(markup)).toContain('390 kamas')
    expect(text(markup)).toContain('1 × Pico de tofu')
    expect(text(markup)).toContain('1 × Combate (solo)')
    expect(markup).toContain('<a href="/esto-hace-aguas">Esto hace aguas</a>')
  })

  it('las partes van en una banda (.facts) dentro de .qhead__facts, que mide su columna', () => {
    const markup = html(<QuestHeader title="x" data={data} />)
    expect(markup).toMatch(/<div class="qhead__facts"><div class="facts"><section /)
  })

  it('cada objeto de Necesitarás copia su nombre; las notas y la bolsa no copian nada', () => {
    const needs = {
      ...data,
      needs: {
        items: [{ item: { name: 'Pluma de Kwak de viento', icon }, quantity: 10 }],
        notes: [{ quantity: 1, label: 'Combate (solo)', combat: true }],
      },
    }
    const markup = html(<QuestHeader title="x" data={needs} />)
    const copies = [...markup.matchAll(/data-copy="([^"]+)"/g)].map((m) => m[1])
    // El /travel del PNJ y el objeto: ni la nota ni los objetos de la recompensa.
    expect(copies).toEqual(['/travel 7,-19', 'Pluma de Kwak de viento'])
    expect(markup).toContain('data-copy-label="Copiar Pluma de Kwak de viento"')
    expect(markup).toContain(
      'data-copy-failed="No se pudo copiar. Busca «Pluma de Kwak de viento» en el juego."',
    )
    // La fila sigue igual: el icono en su hueco, «10 ×» y el nombre, que es el botón.
    expect(markup).toMatch(/<li class="row copyhost"><span class="well"/)
    expect(markup).toMatch(
      /<b>10 ×<\/b> <span class="copyname" data-copy="Pluma de Kwak de viento"/,
    )
    expect(text(markup)).toContain('10 × Pluma de Kwak de viento')
  })

  it('un objeto de Necesitarás sin cantidad sale solo con su nombre, sin «×»', () => {
    const needs = {
      ...data,
      needs: { items: [{ item: { name: 'Elixir de arakna', icon } }], notes: [] },
    }
    const markup = html(<QuestHeader title="x" data={needs} />)
    expect(markup).toMatch(/<span><span class="copyname" data-copy="Elixir de arakna"/)
    expect(text(markup)).not.toContain('× Elixir de arakna')
  })

  it('Necesitarás: primero la lista de objetos y después, aparte, la de notas', () => {
    const needs = {
      ...data,
      needs: {
        items: [
          { item: { name: 'Pluma de Kwak de viento', icon }, quantity: 10 },
          { item: pico, quantity: 2 },
        ],
        notes: [
          { quantity: 1, label: 'Combate (solo)', combat: true },
          { quantity: 1, label: 'Mazmorra Guarida del Maxilubo', combat: false },
        ],
      },
    }
    const markup = html(<QuestHeader title="x" data={needs} />)
    const section = markup.slice(
      markup.indexOf('>Necesitarás</h2>'),
      markup.indexOf('</section>', markup.indexOf('>Necesitarás</h2>')),
    )
    const items = section.indexOf('<ul role="list" class="needs__items">')
    const notes = section.indexOf('<ul role="list" class="needs__notes">')
    expect(items).toBeGreaterThan(-1)
    expect(notes).toBeGreaterThan(items)
    // Cada lista solo lleva lo suyo: los objetos copian, las notas no.
    expect(section.slice(items, notes).match(/class="row copyhost"/g)).toHaveLength(2)
    expect(section.slice(notes).match(/<li /g)).toHaveLength(2)
    expect(section.slice(notes)).not.toContain('data-copy')
    expect(text(section.slice(notes))).toContain('1 × Mazmorra Guarida del Maxilubo')
  })

  it('Necesitarás: el detalle de un objeto va tras su nombre, fuera del botón de copiar', () => {
    const needs = {
      ...data,
      needs: {
        items: [{ item: pico, quantity: 1, detail: 'opcional' }],
        notes: [],
      },
    }
    const markup = html(<QuestHeader title="x" data={needs} />)
    expect(text(markup)).toContain('1 × Pico de tofu (opcional)')
    expect(markup).toContain('data-copy="Pico de tofu"')
    expect(markup).toMatch(/<\/span> <span class="needs__detail">\(opcional\)<\/span>/)
  })

  it('Necesitarás: un objeto de misión va con su icono y cantidad, pero su nombre no se copia', () => {
    const needs = {
      ...data,
      needs: {
        items: [
          { item: pico, quantity: 1 },
          { item: { name: 'Kama de hielo', icon }, quantity: 25, quest: true as const },
        ],
        notes: [],
      },
    }
    const markup = html(<QuestHeader title="x" data={needs} />)
    const rows = markup.split('<li ').filter((row) => row.includes('Kama de hielo'))
    expect(rows).toHaveLength(1)
    expect(text(rows[0]!)).toContain('25 × Kama de hielo')
    expect(rows[0]).toContain('<img')
    // Sin copia: ni el control ni la fila que lo cubre.
    expect(rows[0]).not.toContain('data-copy')
    expect(rows[0]).not.toContain('copyhost')
    // El resto sigue copiándose.
    expect(markup).toContain('data-copy="Pico de tofu"')
  })

  it('Necesitarás sin notas no pinta su lista; sin objetos, tampoco la de objetos', () => {
    const onlyItems = { ...data, needs: { items: [{ item: pico, quantity: 1 }], notes: [] } }
    expect(html(<QuestHeader title="x" data={onlyItems} />)).not.toContain('needs__notes')
    expect(html(<QuestHeader title="x" data={data} />)).not.toContain('needs__items')
    expect(html(<QuestHeader title="x" data={data} />)).toContain('needs__notes')
  })

  it('los objetos de la recompensa van en la bolsa: un botón que abre su lista', () => {
    const markup = html(<QuestHeader title="x" data={data} />)
    const button = markup.match(/<button [^>]*class="bag__btn"[^>]*>/)?.[0] ?? ''
    expect(button).toContain('type="button"')
    expect(button).toContain('aria-expanded="false"')
    const controls = button.match(/aria-controls="([^"]+)"/)?.[1]
    expect(controls).toBeTruthy()
    expect(markup).toContain(
      `<ul role="list" id="${controls}" class="bag__list" aria-label="Objetos de recompensa">`,
    )
    // El icono de la bolsa del juego solo existe a 24px: no se amplía.
    expect(markup).toContain('src="/img/game/bolsa.webp" width="24" height="24" alt=""')
    expect(text(markup)).toContain('2 objetos')
    // La XP y los kamas siguen siendo filas; los objetos, solo dentro de la lista.
    const list = markup.slice(markup.indexOf('class="bag__list"'))
    expect(text(list)).toContain('1 × Pico de tofu')
    expect(text(list)).toContain('1 × Ojo de arakmutada')
    expect(list).toContain('src="/img/item-366.webp"')
    expect(markup.match(/data-bag=""/g)).toHaveLength(1)
  })

  it('con un solo objeto, la bolsa dice «1 objeto»', () => {
    const one = { ...data, rewards: { ...data.rewards, items: [data.rewards.items[0]!] } }
    expect(text(html(<QuestHeader title="x" data={one} />))).toContain('1 objeto')
    expect(text(html(<QuestHeader title="x" data={one} />))).not.toContain('1 objetos')
  })

  it('sin objetos de recompensa no hay bolsa', () => {
    const none = { ...data, rewards: { ...data.rewards, items: [] } }
    const markup = html(<QuestHeader title="x" data={none} />)
    expect(markup).not.toContain('data-bag')
    expect(markup).not.toContain('bolsa.webp')
    expect(text(markup)).toContain('390 kamas')
  })

  it('un objeto sin icono deja el hueco vacío; una línea sin icono no lleva hueco', () => {
    const markup = html(<QuestHeader title="x" data={data} />)
    expect(markup).toContain('<span class="well" aria-hidden="true"></span>')
    expect(markup).toMatch(/<li class="row"><span>Nivel mínimo 20<\/span><\/li>/)
  })

  it('por tramos de nivel: un grupo por tramo con su XP, sus kamas y sus objetos, sin bolsa', () => {
    const tiers: QuestHeaderData = {
      ...data,
      rewards: {
        levels: [
          {
            levelMin: 1,
            levelMax: 109,
            xp: 1_329_586,
            kamas: 14_041,
            items: [{ item: { name: 'Cupón chocolate', icon }, quantity: 5 }],
          },
          {
            levelMin: 180,
            levelMax: 200,
            xp: 2_750_000,
            items: [{ item: { name: 'Cupón praliné' }, quantity: 5 }],
          },
        ],
        items: [],
        notes: ['Emote: Saludar'],
      },
    }
    const markup = html(<QuestHeader title="x" data={tiers} />)
    expect(markup).not.toContain('data-bag')
    const groups = markup.split('class="rew-level"').slice(1)
    expect(groups).toHaveLength(2)
    expect(text(groups[0]!)).toContain('Nivel 1 a 109')
    expect(text(groups[0]!)).toContain('1 329 586 XP')
    expect(text(groups[0]!)).toContain('14 041 kamas')
    expect(text(groups[0]!)).toContain('5 × Cupón chocolate')
    expect(text(groups[1]!)).toContain('Nivel 180 a 200')
    expect(text(groups[1]!)).not.toContain('kamas')
    // Cada tramo es una lista con nombre: el lector de pantalla dice de qué niveles es.
    expect(markup).toContain('aria-label="Nivel 1 a 109"')
    expect(text(markup)).toContain('Emote: Saludar')
  })

  it('sin datos no pinta las columnas', () => {
    const empty: QuestHeaderData = {
      meta: {},
      prerequisites: [],
      needs: { items: [], notes: [] },
      rewards: { items: [], notes: [] },
    }
    expect(html(<QuestHeader title="x" data={empty} />)).not.toContain('qhead__facts')
  })
})

describe('IMAGE_SIZES', () => {
  // Desde 64rem la raíz es el 110 % y el margen lateral, el 5 % de la ventana (3rem entre 1024
  // y 1056px): la fila del contenido mide el 90 % de la ventana hasta 110rem (1936px), que
  // alcanza a 2151px. La columna de 55rem mide 968px.
  it('las capturas ocupan la columna de lectura: 880px, 968px con la raíz al 110 %', () => {
    expect(IMAGE_SIZES.prose).toBe(
      '(min-width: 67.3rem) 968px, (min-width: 64rem) 90vw, ' +
        '(min-width: 58rem) 880px, (min-width: 40rem) calc(100vw - 48px), calc(100vw - 32px)',
    )
  })

  // La fila del paso va de margen a margen y sus capturas la llenan: dos columnas y tres desde
  // una fila de 81rem (ventana de 1584px), ninguna de más de 40rem (704px). Con el contenido
  // parado en 110rem (desde 2152px) caben tres de 634px. Las media queries de sizes van en
  // rem de 16px.
  it('las capturas de un paso llenan la fila: dos o tres por fila, hasta 704px', () => {
    expect(IMAGE_SIZES.half).toBe(
      '(min-width: 134.5rem) 634px, (min-width: 99rem) calc(30vw - 12px), ' +
        '(min-width: 64rem) calc(45vw - 9px), ' +
        '(min-width: 40rem) calc(50vw - 32px), calc(100vw - 32px)',
    )
  })

  // Una pareja, como una sola: media fila hasta 36rem (633,6px) cada una, con la ventana a
  // 1427,6px; en una pantalla más ancha no crece (Torre, 2026-11-23: a 1920px medían 855px).
  it('una pareja de capturas: media fila hasta 634px, como una sola', () => {
    expect(IMAGE_SIZES.pair).toBe(
      '(min-width: 89.3rem) 634px, (min-width: 64rem) calc(45vw - 9px), ' +
        '(min-width: 40rem) calc(50vw - 32px), calc(100vw - 32px)',
    )
  })

  // Una sola: media fila hasta 36rem (633,6px), con la ventana a 1427,6px.
  it('una captura sola: media fila hasta 634px', () => {
    expect(IMAGE_SIZES.single).toBe(
      '(min-width: 89.3rem) 634px, (min-width: 64rem) calc(45vw - 9px), ' +
        '(min-width: 40rem) calc(50vw - 32px), calc(100vw - 32px)',
    )
  })

  // El vídeo crece hasta 81rem (1425,6px), que alcanza con la ventana a 1584px.
  it('el vídeo ocupa la columna hasta 81rem', () => {
    expect(IMAGE_SIZES.video).toBe(
      '(min-width: 99rem) 1426px, (min-width: 64rem) 90vw, ' +
        '(min-width: 40rem) calc(100vw - 48px), calc(100vw - 32px)',
    )
  })
})

describe('GAME_ICONS', () => {
  it('la bolsa del inventario es el archivo del juego de 24px', () => {
    expect(GAME_ICONS.bag).toEqual({ src: '/img/game/bolsa.webp', size: 24 })
  })
})

describe('IconWell', () => {
  it('el icono del juego a 34px como mucho, decorativo', () => {
    expect(html(<IconWell icon="combat" />)).toContain(
      '<img src="/img/game/combate.webp" width="34" height="34" alt=""',
    )
    expect(html(<IconWell icon="achievement" />)).toContain('width="28" height="28"')
  })

  it('pinta el icono a su tamaño en rem, para crecer con la fuente raíz', () => {
    expect(html(<IconWell icon="combat" />)).toContain(
      'class="size-(--icon)" style="--icon:2.125rem"',
    )
    // Un archivo más pequeño que el hueco no pasa de su tamaño con la raíz al 110 %.
    expect(html(<IconWell icon="xp" />)).toContain('style="--icon:min(1.5rem, 24px)"')
  })

  it('dice qué lleva, para el color de su marco de rombo (game.css)', () => {
    expect(html(<IconWell icon="kamas" />)).toContain('<span class="well" data-icon="kamas"')
    // El jefe de una mazmorra es una imagen, pero su marco es el de las mazmorras.
    const boss = { src: '/media/jefe.webp', width: 120, height: 144 }
    expect(html(<IconWell image={boss} kind="dungeon" />)).toContain('data-icon="dungeon"')
    expect(html(<IconWell image={boss} />)).not.toContain('data-icon')
  })
})

describe('QuestSteps', () => {
  it('una lista ordenada de pasos con su ancla, sin números, títulos ni casillas', () => {
    const markup = html(
      <QuestSteps
        steps={[
          { id: 'paso-1', content: <p>Habla con Hupe Esse.</p> },
          { id: 'paso-2', pin: { x: 5, y: -18 }, content: <p>Ve al zaap.</p> },
        ]}
      />,
    )
    expect(markup).toMatch(/<h2 id="[^"]+" class="sr-only">Pasos<\/h2>/)
    expect(markup.match(/<li id="paso-\d"/g)).toHaveLength(2)
    expect(markup).not.toContain('qstep__n')
    expect(markup).not.toContain('data-step')
    expect(markup).not.toContain('<h3')
    expect(markup).not.toContain('type="checkbox"')
    expect(markup).toContain('data-copy="/travel 5,-18"')
  })
})

describe('TorreTips', () => {
  it('Torre recortado, decorativo, con el título a su lado y el bocadillo debajo', () => {
    const markup = html(
      <TorreTips>
        <p>Intenta vencer primero al Ramán.</p>
      </TorreTips>,
    )
    expect(markup).toMatch(/<aside class="torre" aria-labelledby="[^"]+">/)
    expect(markup).toContain('src="/img/torre/recorte.webp"')
    expect(markup).toContain('alt=""')
    // El título va fuera del bocadillo, al lado de Torre.
    expect(markup).toMatch(
      /<\/span><h3 id="[^"]+">Recomendaciones de Torre<\/h3><div class="torre__box">/,
    )
  })
})

describe('AchievementChain', () => {
  const quests = [
    { title: 'Esto hace aguas', href: '/esto-hace-aguas' },
    { title: 'Seis pies bajo tierra' },
    { title: 'El cazador cazado', href: '/el-cazador-cazado' },
  ]

  it('marca la misión de la guía y enlaza las demás y el logro', () => {
    const markup = html(
      <AchievementChain name="La ocasión" href="/la-ocasion" quests={quests} current={1} />,
    )
    expect(markup).toContain('<ol')
    expect(markup).toContain('<a href="/la-ocasion">La ocasión</a>')
    expect(markup).toMatch(/aria-current="page"[^>]*>Seis pies bajo tierra/)
    expect(markup).toContain('href="/esto-hace-aguas"')
    expect(markup).toContain('href="/el-cazador-cazado"')
    // La línea sabe cuál va antes, cuál es y cuál sigue.
    expect(markup.match(/<li class="[^"]*"/g)).toEqual([
      '<li class="chain__before"',
      '<li class="chain__here"',
      '<li class="chain__after"',
    ])
  })

  it('sin página publicada del logro, su nombre va sin enlace', () => {
    const markup = html(<AchievementChain name="La ocasión" quests={quests} current={0} />)
    expect(markup).toMatch(/<\/?[^>]*>La ocasión<\/p>/)
    expect(markup).not.toContain('>La ocasión</a>')
  })
})

describe('VideoFacade', () => {
  it('YouTube: un enlace al vídeo, sin iframe hasta pulsar', () => {
    const markup = html(
      <VideoFacade url="https://www.youtube.com/watch?v=VaY3tyYTq4A" title="El camino" />,
    )
    expect(markup).not.toContain('<iframe')
    expect(markup).toContain('href="https://www.youtube.com/watch?v=VaY3tyYTq4A"')
    expect(markup).toContain(
      'data-video-embed="https://www.youtube-nocookie.com/embed/VaY3tyYTq4A?autoplay=1"',
    )
    expect(markup).toContain('aria-label="Ver el vídeo: El camino"')
    expect(markup).not.toContain('ytimg')
  })

  it('la portada ocupa la columna de lectura: sizes de la columna', () => {
    const poster = {
      src: '/img/v-800.webp',
      width: 800,
      height: 450,
      srcSet: [
        { src: '/img/v-480.webp', width: 480 },
        { src: '/img/v-800.webp', width: 800 },
      ],
    }
    const markup = html(
      <VideoFacade
        url="https://www.youtube.com/watch?v=VaY3tyYTq4A"
        title="El camino"
        poster={poster}
      />,
    )
    expect(markup).toContain('srcSet="/img/v-480.webp 480w, /img/v-800.webp 800w"')
    expect(markup).toContain(`sizes="${IMAGE_SIZES.video}"`)
  })

  it('un dato guardado que no es de YouTube: un enlace normal, solo por si acaso', () => {
    const markup = html(<VideoFacade url="https://vimeo.com/1" title="Otro" />)
    expect(markup).toContain('href="https://vimeo.com/1"')
    expect(markup).not.toContain('data-video-embed')
  })
})

describe('QuestFacts: notas con enlace', () => {
  it('una nota de Necesitarás y una de Recompensas con href se pintan como enlace, con su texto', () => {
    const markup = html(
      <QuestFacts
        facts={{
          prerequisites: [],
          needs: {
            items: [],
            notes: [{ quantity: 2, label: 'Dofus moteado', combat: false, href: '/dofus-moteado' }],
          },
          rewards: {
            items: [],
            notes: ['Tinta espectacular'],
            noteLinks: { 'Tinta espectacular': '/tinta' },
          },
        }}
      />,
    )
    expect(markup).toContain('<a href="/dofus-moteado">Dofus moteado</a>')
    expect(markup).toContain('<a href="/tinta">Tinta espectacular</a>')
    expect(markup).toContain('<b>')
  })
})

describe('QuestFacts: títulos dentro de una frase', () => {
  const facts = (extra: Partial<QuestHeaderData['needs']['notes'][number]> = {}) => ({
    prerequisites: [
      {
        label: 'Nordalía en curso',
        segments: [{ text: 'Nordalía', href: '/nordalia' }, { text: ' en curso' }],
        quest: true,
      },
      { label: 'Esto hace aguas', href: '/esto-hace-aguas', quest: true },
    ],
    needs: {
      items: [],
      notes: [
        {
          label: 'Terminar Los tótems de Maimane',
          segments: [
            { text: 'Terminar ' },
            { text: 'Los tótems de Maimane', href: '/los-totems-de-maimane' },
          ],
          combat: false,
          ...extra,
        },
      ],
    },
    rewards: { items: [], notes: [] },
  })

  it('Prerrequisitos y Necesitarás enlazan solo el título y dejan el resto como texto', () => {
    const markup = html(<QuestFacts facts={facts()} />)
    expect(markup).toContain('<a href="/nordalia">Nordalía</a> en curso')
    expect(markup).toContain('Terminar <a href="/los-totems-de-maimane">Los tótems de Maimane</a>')
    expect(markup).not.toContain('<a href="/nordalia">Nordalía en curso</a>')
  })

  it('una fila que es entera un título sigue enlazada entera, con su icono de misión', () => {
    const markup = html(<QuestFacts facts={facts()} />)
    expect(markup).toContain('<a href="/esto-hace-aguas">Esto hace aguas</a>')
    expect(markup).toContain('src="/img/game/mision.webp"')
  })
})
