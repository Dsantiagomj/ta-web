// «Misiones hechas en toda la web» en el servidor (QUEST-1..3, DESIGN.md, Quest done control):
// el marcado es el mismo para todo el mundo (las páginas son ISR, S11). `html[data-premium]`
// (modeScript, applyPremium) decide con CSS qué se ve: a Premium, el botón; a los demás, el
// candado, sin una línea de JavaScript. La isla de Premium (quest-done-island.ts) solo se baja
// con sesión Premium y es la que da vida al botón y pone las marcas en las filas.

import { PREMIUM_HREF, premiumStrings } from '@/components/members/premium/PremiumLock'
import { LockIcon } from '@/components/members/row-icons'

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

/**
 * El botón «Marcar como hecha» de la cabecera de una guía de misión. Llega desactivado: lo
 * activa la isla cuando sabe si la misión está hecha. Sin Premium, en su lugar, el mismo botón
 * con candado que al pulsarlo dice qué da Premium (un <details>: sin JavaScript).
 */
export function QuestDoneControl({ id }: { id: number }) {
  return (
    <div className="qd" data-qdone={id}>
      <button type="button" className="qd__btn qd__btn--on" aria-pressed="false" disabled>
        <DoneCheck />
        <span className="qd__t">{s.mark}</span>
      </button>
      <p className="qd__note" hidden>
        {s.everywhere}
      </p>
      <details className="qd-lock">
        <summary className="qd__btn">
          <span className="qd-lock__i">
            <LockIcon />
          </span>
          {s.mark}
        </summary>
        <LockLine>{s.lockGuide}</LockLine>
      </details>
    </div>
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

/** Las misiones de una fila para `data-q`: varias, si es una fila de alternativas. */
export const questIdsAttr = (ids: readonly number[] | undefined) =>
  ids && ids.length > 0 ? ids.join(' ') : undefined
