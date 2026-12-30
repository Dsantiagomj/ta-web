import type { CSSProperties, Key, ReactNode } from 'react'

import { Disclosure } from '@/components/ui/Disclosure'
import { questMarkAttr } from '@/lib/checklists/progress/quest-mark'

import '@/components/game/game.css'
import './achievement.css'

// Lo que pintan las guías de Dofus de sus logros (DofusGuideParts.tsx): la ficha plegable y la lista
// numerada. La página de un logro tiene sus propias piezas, en page/.

/**
 * Una parte plegable de la ficha: su título es el resumen de un <details>, con el chevron.
 * Cerrada en el HTML: en el móvil y la tableta se abre al pulsarla; desde 64rem el CSS ya la
 * enseña abierta y la isla de la página la abre y no deja cerrarla. La guía de Dofus pinta su
 * ficha con ella.
 */
export function SheetFold({
  id,
  label,
  className = 'lsheet__p',
  children,
}: {
  id: string
  label: string
  className?: string
  children: ReactNode
}) {
  return (
    <section className={className} aria-labelledby={id}>
      <Disclosure
        className="lsheet__d"
        data-sheet=""
        summaryClassName="lsheet__s"
        summary={
          <h2 className="lsheet__k" id={id}>
            {label}
          </h2>
        }
      >
        <div className="lsheet__body">{children}</div>
      </Disclosure>
    </section>
  )
}

/** Una fila de la lista numerada: su número, el PNJ (o lo que va en su sitio) y su texto. */
export interface NumberedQuest {
  key: Key
  /** El número en su rombo; sin él, el rombo va vacío. */
  number?: number
  /** El enlace del título cubre la fila: toda la fila abre la guía. */
  link: boolean
  npc?: ReactNode
  /** El tono del rombo (1 a 8); sin él, el de su lugar en la lista. */
  hue?: number
  /** Sus misiones de DofusDB (QUEST-2): la isla de Premium la marca como hecha. */
  questIds?: number[]
  /** Las pide todas, no una de ellas. */
  allQuests?: boolean
  /** El título (lq__t) y lo que va debajo. */
  children: ReactNode
}

/**
 * La lista numerada de misiones (DESIGN.md, Achievement page, «Las misiones, en orden»): el
 * número en un rombo sobre la línea que las une, el PNJ que la da y el texto. La guía de Dofus pinta
 * con ella las misiones de cada logro.
 */
export function NumberedQuests({ quests }: { quests: NumberedQuest[] }) {
  return (
    <ol className="lq__list" role="list">
      {quests.map((quest, index) => (
        <li
          key={quest.key}
          className="lq__item"
          style={
            quest.hue ? ({ '--v': `var(--color-hue-${quest.hue})` } as CSSProperties) : undefined
          }
          data-link={quest.link ? '' : undefined}
          data-first={index === 0 ? '' : undefined}
          data-last={index === quests.length - 1 ? '' : undefined}
          data-q={questMarkAttr(quest.questIds, quest.allQuests)}
        >
          {/* El <ol> ya dice el número a los lectores de pantalla. */}
          <span className="lq__n" aria-hidden="true">
            {quest.number}
          </span>
          <span className="lq__npc" aria-hidden="true">
            {quest.npc}
          </span>
          <div className="lq__txt">{quest.children}</div>
        </li>
      ))}
    </ol>
  )
}
