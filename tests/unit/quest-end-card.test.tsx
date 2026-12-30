import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { OverlayPromo } from '@/components/game/OverlayPromo'
import { QuestHeader } from '@/components/game/QuestHeader'
import { QuestDock } from '@/components/game/QuestDone'
import { QuestEnd } from '@/components/game/QuestEnd'
import { dockHidden, endReached } from '@/components/game/quest-dock'
import { type GuideEnding, guideEnding } from '@/lib/guides/ending'
import type { NextQuestCardData, QuestHeaderData } from '@/lib/guides/page'

// Propuesta D (guia-propuesta-d, S1): «Marcar como hecha» sale de la cabecera y va al final
// de la guía, con un solo mensaje de Premium para quien no lo tiene. La página es ISR: el marcado
// es el mismo para todos y `html[data-premium]` (CSS) decide qué se ve.

const data: QuestHeaderData = {
  meta: { zone: 'Astrub', level: 20, achievement: { position: 1, total: 2 } },
  prerequisites: [],
  needs: { items: [], notes: [] },
  rewards: { items: [], notes: [] },
}

describe('la cabecera', () => {
  const header = renderToStaticMarkup(
    <QuestHeader title="Un hierro" data={data} questId={5} save={{ id: 7 }} />,
  )

  it('lleva «Marcar como hecha» entre sus botones, y la marca «Hecha», oculta', () => {
    expect(header).toMatch(/class="qhead__acts">.*<button [^>]*class="qhead__mark" data-qtop="5"/)
    // El sitio del botón del final sigue siendo uno solo.
    expect(header).not.toContain('data-qdone')
    expect(header).toMatch(/<a [^>]*class="qhead__done"[^>]*>/)
    expect(header).toMatch(/<a [^>]*href="#fin"[^>]*hidden/)
  })

  it('sin misión de DofusDB no hay nada que marcar', () => {
    const none = renderToStaticMarkup(
      <QuestHeader title="Un hierro" data={data} save={{ id: 7 }} />,
    )
    expect(none).not.toContain('qhead__done')
    expect(none).not.toContain('qhead__mark')
  })
})

describe('el final', () => {
  const image = (src: string) => ({ src, width: 10, height: 10 })
  const next: NextQuestCardData = {
    title: 'El cazador cazado',
    href: '/el-cazador-cazado',
    level: 25,
    npc: 'Kerubim',
    coordinates: { x: 3, y: -17 },
    giver: image('/kerubim.webp'),
    scene: image('/astrub.webp'),
  }
  const page = { name: 'La ocasión', slug: 'la-ocasion', published: true }
  const chain = {
    quests: [{ title: 'Un hierro' }, { title: 'El cazador cazado', href: '/el-cazador-cazado' }],
    current: 0,
    page,
  }
  const following = {
    name: 'Un paso más',
    slug: 'un-paso-mas',
    levels: 'Nivel 20 a 35',
    zone: 'Pandala',
    scene: image('/pandala.webp'),
  }
  const achievement = { chain, next: null }
  const zoneBackground = image('/zona.webp')
  const end = (ending: GuideEnding, id: number | null = 5) =>
    renderToStaticMarkup(<QuestEnd id={id} ending={ending} />)
  const text = (markup: string) =>
    markup
      .replace(/<style.*?<\/style>/s, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
  const card = end(guideEnding({ card: next, achievement, zoneBackground }))

  it('lleva la pregunta, el botón, el porqué y el hueco de la nota', () => {
    expect(card).toContain('id="fin"')
    expect(card).toContain('¿Terminaste la misión?')
    expect(card).toContain('Marcar como hecha')
    expect(card).toContain('Sale hecha también en tus checklists, logros y guías de Dofus.')
    expect(card).toMatch(/<div [^>]*data-notes-add="[^"]*"[^>]*hidden=""/)
  })

  it('la misión siguiente es una escena: su paisaje, quien la da y un enlace con el botón', () => {
    expect(card).toMatch(
      /<a class="fin__next" href="\/el-cazador-cazado" data-next-quest="">.*Seguir con la misión.*<\/a>/,
    )
    expect(text(card)).toContain('Siguiente misión El cazador cazado Nivel 25 .')
    expect(card).toContain('src="/astrub.webp"')
    expect(card).toContain('src="/kerubim.webp"')
    expect(card).not.toContain('/zona.webp')
    expect(card.indexOf('fin__next"')).toBeGreaterThan(card.indexOf('Marcar como hecha'))
  })

  it('con la última del logro, lo que sigue es el siguiente logro y no una misión', () => {
    const last = end(
      guideEnding({ card: null, achievement: { ...achievement, next: following }, zoneBackground }),
    )
    expect(last).toContain('href="/un-paso-mas"')
    expect(text(last)).toContain(
      'Terminas el logro. El siguiente Un paso más Nivel 20 a 35. Empieza en Pandala. Ver el logro',
    )
    expect(last).toContain('src="/pandala.webp"')
    expect(last).not.toContain('data-next-quest')
  })

  it('sin nada que siga, el paisaje es el de la guía y queda la cadena', () => {
    const alone = end(guideEnding({ card: null, achievement, zoneBackground }))
    expect(alone).not.toContain('class="fin__next"')
    expect(alone).toContain('src="/zona.webp"')
    expect(alone).toContain('<a href="/la-ocasion">La ocasión</a>')
  })

  it('un logro de una misión no pinta cadena; sin publicar, va sin enlace', () => {
    const one = { ...achievement, chain: { ...chain, quests: [{ title: 'Un hierro' }] } }
    expect(guideEnding({ card: next, achievement: one }).chain).toBeUndefined()
    const draft = { ...achievement, chain: { ...chain, page: { ...page, published: false } } }
    expect(guideEnding({ card: next, achievement: draft }).chain).not.toHaveProperty('href')
  })

  it('una entrada de la caché de antes de la cadena sigue saliendo', () => {
    expect(guideEnding({ card: next, achievement: {} })).not.toHaveProperty('chain')
  })

  it('sin misión de DofusDB no hay nada que marcar; sin nada más, no hay final', () => {
    const unmarked = end(guideEnding({ card: next, achievement }), null)
    expect(unmarked).not.toContain('¿Terminaste la misión?')
    expect(unmarked).toContain('class="fin__next"')
    expect(end({}, null)).toBe('')
  })

  it('no vende nada: lo de Premium se cuenta debajo', () => {
    expect(card).not.toContain('Ver Premium')
  })

  it('si solo queda marcarla, la escena entera es de Premium', () => {
    expect(end({})).toContain('data-only-done=""')
    expect(card).not.toContain('data-only-done')
  })
})

describe('«Esta guía, encima del juego»', () => {
  const demo = {
    shot: { src: '/captura.webp', width: 800, height: 500 },
    steps: [
      { number: 4, text: 'Ve a [20,-27] y entra.' },
      { number: 5, text: 'Habla con Chonayu.' },
      { number: 6, text: 'Vuelve.' },
    ],
    total: 12,
  }
  const promo = renderToStaticMarkup(<OverlayPromo title="Un hierro" demo={demo} />)

  it('dice lo que da Premium una sola vez, con «Ver Premium»', () => {
    expect(promo).toContain('>Esta guía, encima del juego</h2>')
    expect(promo).toContain('sale hecha en tus checklists, logros y guías de Dofus')
    expect(promo).toContain('con tus notas y sin anuncios')
    expect(promo.match(/href="\/premium"[^>]*>Ver Premium/g)).toHaveLength(1)
  })

  it('la ventana de muestra pasa los pasos de esta guía, y un lector de pantalla no la lee', () => {
    expect(promo).toMatch(/<div class="enc__game" aria-hidden="true">/)
    expect(promo).toContain('<p class="enc__title">Un hierro</p>')
    expect(promo).toContain('Paso 4 de 12')
    expect(promo).toContain('Ve a <b>[20,-27]</b> y entra.')
    expect(promo).toContain('src="/captura.webp"')
    expect(promo).not.toMatch(/<button/)
  })

  it('sin pasos que enseñar, queda el texto', () => {
    const alone = renderToStaticMarkup(<OverlayPromo title="Un hierro" demo={null} />)
    expect(alone).toContain('Ver Premium')
    expect(alone).not.toContain('enc__game"')
  })
})

describe('la barra del móvil', () => {
  const dock = renderToStaticMarkup(<QuestDock id={5} />)

  it('lleva «Marcar hecha» e «Ir al final», y llega escondida y desactivada', () => {
    expect(dock).toContain('Marcar hecha')
    expect(dock).toMatch(/<a class="qdock__fin" href="#fin">Ir al final<\/a>/)
    expect(dock).toContain('data-off=""')
    expect(dock).toMatch(/qdock__done"[^>]*disabled/)
  })

  it('se esconde mientras se ve el final (o ya se pasó) y con la misión hecha', () => {
    expect(dockHidden({ endReached: false, done: false })).toBe(false)
    expect(dockHidden({ endReached: true, done: false })).toBe(true)
    expect(dockHidden({ endReached: false, done: true })).toBe(true)
    expect(endReached({ isIntersecting: true, top: 300 })).toBe(true)
    expect(endReached({ isIntersecting: false, top: -40 })).toBe(true)
    expect(endReached({ isIntersecting: false, top: 900 })).toBe(false)
  })
})
