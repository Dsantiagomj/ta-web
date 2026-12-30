// «Misiones hechas en toda la web» en el servidor (QUEST-1..3, DESIGN.md, Quest done control):
// el marcado es el mismo para todo el mundo (las páginas son ISR, S11). `html[data-premium]`
// (modeScript, applyPremium) decide con CSS qué se ve: a Premium, el botón; a los demás, lo que diga
// el final de la guía (QuestEnd), sin una línea de JavaScript. La isla de Premium (quest-done-island.ts) solo se baja
// con sesión Premium y es la que da vida al botón y pone las marcas en las filas.

import { questMarkAttr } from '@/lib/checklists/progress/quest-mark'

import { questDoneStrings as s } from './quest-done-strings'

/** El círculo de la marca, el mismo de las checklists (sin la marca, vacío). */
export function DoneCheck() {
  return (
    <span className="qd__ck" aria-hidden="true">
      <svg viewBox="0 0 16 16">
        <path d="M3.5 8.5l3 3 6-7" />
      </svg>
    </span>
  )
}

/** La misión de la guía y, si explica varias que el juego pide juntas, todas ellas. */
interface GuideQuest {
  id: number
  shared?: readonly number[]
}

const guideMark = ({ id, shared }: GuideQuest) => questMarkAttr(shared ?? [id], true)

/**
 * El botón «Marcar como hecha» del final de la guía (propuesta D, DESIGN.md, Quest done
 * control), con el personaje activo al lado y, debajo, por qué sale hecha en todas partes. Llega
 * desactivado: lo activa la isla cuando sabe si la misión está hecha y con qué personaje. Solo lo
 * ve quien tiene Premium (`html[data-premium]`, CSS); el resto ve el mensaje de `QuestEnd`.
 */
export const QuestDoneControl = (quest: GuideQuest) => (
  <DoneControl mark={guideMark(quest)} text={s.mark} note={s.everywhere} />
)

/** El mismo botón para lo que diga `mark`: en un logro, todas sus misiones. */
export function DoneControl({
  mark,
  text,
  note,
}: {
  mark: string | undefined
  text: string
  note: string
}) {
  return (
    <div className="qd" data-qdone={mark}>
      <button type="button" className="qd__btn qd__btn--on" aria-pressed="false" disabled>
        <DoneCheck />
        <span className="qd__t">{text}</span>
        <span className="qd__who" hidden />
      </button>
      <p className="qd__note">{note}</p>
    </div>
  )
}

/**
 * «Marcar como hecha» en la cabecera, bajo los demás botones, desde 48rem: en el móvil ya está siempre a
 * mano en su barra (QuestDock). Hace lo mismo que el del final, y como él llega desactivado, solo se
 * ve con Premium y le da vida la isla. Con quién se marca lo dicen las caras de al lado.
 */
export function QuestMarkTop({ id, shared }: GuideQuest) {
  return (
    <button
      type="button"
      className="qhead__mark"
      data-qtop={guideMark({ id, shared })}
      aria-pressed="false"
      disabled
    >
      <DoneCheck />
      <span className="qhead__mark-t">{s.mark}</span>
    </button>
  )
}

/**
 * La barra fija del móvil (< 48rem), solo Premium: «Marcar hecha» con el personaje y «Ir al
 * final». La isla la esconde mientras se ve el final de la guía y cuando la misión ya está hecha.
 */
export function QuestDock({ id, shared }: GuideQuest) {
  return (
    <div className="qdock" data-qdock={guideMark({ id, shared })} data-off="">
      <button type="button" className="qdock__done" aria-pressed="false" disabled>
        <DoneCheck />
        <span className="qdock__t">{s.dockMark}</span>
      </button>
      <span className="qdock__who" hidden />
      <a className="qdock__fin" href="#fin">
        {s.dockToEnd}
      </a>
    </div>
  )
}

/**
 * «✓ Hecha · Lin» junto al título, con la misión hecha: lleva al final. Lo muestra la isla. En la guía
 * de una misión, solo en el móvil: desde 48rem lo dice el botón de la cabecera.
 */
export function QuestDoneTag() {
  return (
    <a className="qhead__done" href="#fin" hidden>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M3.5 8.5l3 3 6-7" />
      </svg>
      <span className="qhead__done-t">{s.done}</span>
    </a>
  )
}
