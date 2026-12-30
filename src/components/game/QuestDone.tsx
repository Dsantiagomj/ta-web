// «Misiones hechas en toda la web» en el servidor (QUEST-1..3, DESIGN.md, Quest done control):
// el marcado es el mismo para todo el mundo (las páginas son ISR, S11). `html[data-premium]`
// (modeScript, applyPremium) decide con CSS qué se ve: a Premium, el botón; a los demás, el
// candado, sin una línea de JavaScript. La isla de Premium (quest-done-island.ts) solo se baja
// con sesión Premium y es la que da vida al botón y pone las marcas en las filas.

import type { ReactNode } from 'react'

import { PREMIUM_HREF, premiumStrings } from '@/components/members/premium/PremiumLock'
import { LockIcon } from '@/components/members/row-icons'
import { questMarkAttr } from '@/lib/checklists/progress/quest-mark'

import { questDoneStrings as s } from './quest-done-strings'

/** La línea del candado: lo que da y «Ver Premium» (DESIGN.md, Premium lock). */
function LockLine({ children }: { children: string }) {
  return (
    <p className="qd-lock__line">
      <span className="qd-lock__i">
        <LockIcon />
      </span>
      <span>
        {children} <a href={PREMIUM_HREF}>{premiumStrings.seePremium}</a>
      </span>
    </p>
  )
}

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
export function QuestDoneControl({ id, shared }: GuideQuest) {
  return (
    <div className="qd" data-qdone={guideMark({ id, shared })}>
      <button type="button" className="qd__btn qd__btn--on" aria-pressed="false" disabled>
        <DoneCheck />
        <span className="qd__t">{s.mark}</span>
        <span className="qd__who" hidden />
      </button>
      <p className="qd__note">{s.everywhere}</p>
    </div>
  )
}

/**
 * «Marcar como hecha» en la cabecera, bajo la fecha y los demás botones, desde 48rem: en el móvil ya
 * está siempre a mano en su barra (QuestDock). Hace lo mismo que el del final, con el personaje activo
 * al lado, y como él llega desactivado, solo se ve con Premium y le da vida la isla.
 */
export function QuestMarkTop({ id, shared }: GuideQuest) {
  return (
    <span className="qhead__markrow">
      <button
        type="button"
        className="qd__btn qhead__mark"
        data-qtop={guideMark({ id, shared })}
        aria-pressed="false"
        disabled
      >
        <DoneCheck />
        <span className="qd__t">{s.mark}</span>
        <span className="qd__who" hidden />
      </button>
    </span>
  )
}

/**
 * El final de la guía (propuesta D, DESIGN.md, Quest guide: End card): «¿Terminaste la misión?»,
 * el botón con el personaje activo, el hueco de «Dejar una nota para la próxima vez» (lo llena la
 * isla de las notas) y la siguiente misión, todo en una tarjeta. Es la misma para todo el mundo
 * (ISR): quien no tiene Premium ve, en lugar del botón, un solo mensaje con «Ver Premium». Es la
 * pieza donde cabrá «Tus otros personajes».
 */
export function QuestEnd({ id, shared, next }: GuideQuest & { next?: ReactNode }) {
  return (
    <section id="fin" className="qfin" aria-labelledby="qfin-t">
      <h2 id="qfin-t" className="qfin__q">
        {s.endTitle}
      </h2>
      <div className="qfin__prem">
        <QuestDoneControl id={id} shared={shared} />
        <div className="qfin__note" data-notes-add hidden />
      </div>
      <div className="qfin__lock">
        <span className="qd-lock__i">
          <LockIcon />
        </span>
        <p>{s.endLock}</p>
        <a className="qfin__btn" href={PREMIUM_HREF}>
          {premiumStrings.seePremium}
        </a>
      </div>
      {next}
    </section>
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
 * «✓ Hecha · Lin» junto al título, con la misión hecha: lleva al final. Lo muestra la isla, y solo se
 * ve en el móvil: desde 48rem lo dice el botón de la cabecera.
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

/** El candado de una lista de misiones (logro y guía de Dofus): una vez por página. */
export function QuestListLock() {
  return (
    <div className="qd-lock qd-lock--list">
      <LockLine>{s.lockList}</LockLine>
    </div>
  )
}
