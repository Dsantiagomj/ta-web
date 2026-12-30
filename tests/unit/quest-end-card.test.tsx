import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { QuestHeader } from '@/components/game/QuestHeader'
import { QuestDock, QuestEnd } from '@/components/game/QuestDone'
import { dockHidden, endReached } from '@/components/game/quest-dock'
import type { QuestHeaderData } from '@/lib/guides/page'

// Propuesta D (guia-propuesta-d, S1): «Marcar como hecha» va en la cabecera y en la tarjeta
// del final, con un solo mensaje de Premium para quien no lo tiene. La página es ISR: el marcado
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
    expect(header).toMatch(
      /class="qhead__updrow">.*<button [^>]*class="qd__btn qhead__mark" data-qtop="5"/,
    )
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

describe('la tarjeta del final', () => {
  const card = renderToStaticMarkup(
    <QuestEnd id={5} next={<a className="nextq">Siguiente misión</a>} />,
  )

  it('lleva la pregunta, el botón, el porqué y el hueco de la nota', () => {
    expect(card).toContain('id="fin"')
    expect(card).toContain('¿Terminaste la misión?')
    expect(card).toContain('Marcar como hecha')
    expect(card).toContain('Sale hecha también en tus checklists, logros y guías de Dofus.')
    expect(card).toMatch(/<div [^>]*data-notes-add="[^"]*"[^>]*hidden=""/)
  })

  it('la siguiente misión va dentro de la misma tarjeta, después del botón', () => {
    expect(card.indexOf('Siguiente misión')).toBeGreaterThan(card.indexOf('Marcar como hecha'))
    expect(card.indexOf('</section>')).toBeGreaterThan(card.indexOf('Siguiente misión'))
  })

  it('quien no tiene Premium ve un solo mensaje con «Ver Premium», sin otro candado', () => {
    expect(card).toContain(
      'Con Premium la marcas como hecha aquí y sale hecha en tus checklists, logros y guías de Dofus. También guardarla sin conexión y las notas.',
    )
    expect(card.match(/Ver Premium/g)).toHaveLength(1)
    expect(card).toContain('href="/premium"')
    expect(card).not.toContain('<details')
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
