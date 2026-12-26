import { GuideRichText } from '@/components/game/GuideRichText'
import { IconWell } from '@/components/game/IconWell'
import { Picture } from '@/components/ui/Picture'
import type { ChecklistDetails } from '@/lib/checklists/details'
import type { QuestRowView, StepView } from '@/lib/checklists/page'
import { questPlaces } from '@/lib/checklists/places'
import { checklistPageStrings as s } from '@/lib/checklists/strings'

import { Captures } from './Captures'
import { GuideText } from './GuideText'
import { NeedGroups } from './Needs'
import { QuestRow } from './QuestRow'
import { chevron } from './icons'
import { pageStrings as p } from './page-strings'

/** Lo que un ajuste ocultó en el paso, y el botón que lo enseña: lo rellena step-settings.ts. */
function HiddenLine({ kind }: { kind: 'needs' | 'optional' }) {
  return (
    <p className="ck-hid" data-ck-line={kind} hidden>
      <span /> <button type="button" className="ck-hid__b hit-target" />
    </p>
  )
}

/**
 * Un paso entero. La página lleva el primero; los demás llegan a la isla al abrirlos.
 * `details`: quién da cada misión y dónde está cada cosa. `hrefOf`: a dónde llevan sus enlaces a
 * otros pasos.
 */
export function StepDetail({
  step,
  last,
  details,
  hrefOf = (n) => `#paso-${n}`,
}: {
  step: StepView
  last: number
  details?: ChecklistDetails | null
  hrefOf?: (n: number) => string
}) {
  const id = (part: string) => `ck-${part}-${step.n}`
  const places = (quest: QuestRowView) => {
    const detail = details?.q[quest.dofusId]
    return detail && questPlaces(detail)
  }
  return (
    <article
      className="ck-step"
      id={`paso-${step.n}`}
      data-step={step.n}
      aria-labelledby={id('t')}
      {...(step.n === 1 && { 'data-open': '' })}
    >
      <div className="ck-step__scroll">
        <header className="ck-dh">
          <div className="ck-dh__ban" aria-hidden="true">
            {step.banner && (
              <span className="ck-dh__bg">
                <Picture image={step.banner} alt="" sizes="160px" />
              </span>
            )}
            <span className="ck-dh__shade" />
            <span className="ck-dh__num">{step.n}</span>
            {step.zone && <span className="ck-dh__zone">{step.zone}</span>}
            <span className="ck-dh__ground" />
            {step.figure?.image && (
              <span className="ck-dh__fig">
                <Picture image={step.figure.image} alt="" sizes="104px" />
              </span>
            )}
          </div>
          <div className="ck-dh__main">
            <div className="ck-dh__title">
              {step.icon && <IconWell image={step.icon} />}
              <h2 className="ck-dh__t" id={id('t')}>
                <span className="sr-only">{s.stepPrefix(step.n)}</span>
                {step.label}
              </h2>
            </div>
            <p className="ck-micro ck-dh__k">{s.guideText}</p>
            <GuideText step={step} />
            {(step.hasStop || step.hasResolve) && (
              <p className="ck-legend">
                {step.hasStop && <span className="l-stop">{s.legendStop}</span>}
                {step.hasResolve && <span className="l-done">{s.legendResolve}</span>}
              </p>
            )}
            {(step.closedBy ||
              step.closes.length > 0 ||
              step.updates.length > 0 ||
              step.resumedIn.length > 0) && (
              <p className="ck-dh__rel">
                {step.closedBy && (
                  <a
                    className="ck-tag ck-tag--stop hit-target"
                    href={hrefOf(step.closedBy)}
                    data-pick={step.closedBy}
                  >
                    {s.closedIn(step.closedBy)}
                  </a>
                )}
                {step.closes.map((n) => (
                  <a
                    key={n}
                    className="ck-tag ck-tag--done hit-target"
                    href={hrefOf(n)}
                    data-pick={n}
                  >
                    {s.closes(n)}
                  </a>
                ))}
                {step.updates.map((n) => (
                  <a
                    key={`u${n}`}
                    className="ck-tag ck-tag--soft hit-target"
                    href={hrefOf(n)}
                    data-pick={n}
                  >
                    {s.updates(n)}
                  </a>
                ))}
                {step.resumedIn.map((n) => (
                  <a
                    key={`r${n}`}
                    className="ck-tag ck-tag--soft hit-target"
                    href={hrefOf(n)}
                    data-pick={n}
                  >
                    {s.resumedIn(n)}
                  </a>
                ))}
              </p>
            )}
            {step.figure?.name && (
              <p className="ck-dh__fn">
                {step.figure.role && `${step.figure.role}: `}
                <b>{step.figure.name}</b>
              </p>
            )}
            {/* «Buscar gente» (C1): vacío en la página ISR; el botón de la cuenta lo llena con el
                tablero encendido. */}
            <span className="ck-dh__board" data-board-step={step.stepId} />
          </div>
        </header>
        {step.note && (
          <div className="ck-note">
            <b>{s.note}</b> <GuideRichText content={step.note} />
          </div>
        )}
        {step.needs.length > 0 && (
          <section className="ck-sec" aria-labelledby={id('ne')}>
            <h3 className="ck-h3" id={id('ne')}>
              {s.needs}
            </h3>
            <NeedGroups groups={step.needs} heading={4} stepId={step.stepId} />
            <HiddenLine kind="needs" />
          </section>
        )}
        {step.captures && <Captures captures={step.captures} id={id('al')} />}
        {/* Los jefes de las almas salen aquí solo si las almas se ocultan (step-settings.ts). */}
        {(step.bosses.length > 0 || step.captures) && (
          <section
            className="ck-sec"
            aria-labelledby={id('je')}
            {...(step.bosses.length === 0 && { 'data-ck-bosses': 'souls', hidden: true })}
          >
            <h3 className="ck-h3" id={id('je')}>
              {s.bosses}
            </h3>
            <ul role="list" className="ck-rowlist">
              {step.bosses.map((boss) => (
                <li key={boss.name} className="row">
                  {boss.image ? <IconWell image={boss.image} /> : <IconWell icon="combat" />}
                  <span>{boss.name}</span>
                </li>
              ))}
              {step.captures?.souls.map((soul) => (
                <li key={soul.id} className="row" data-ck-soul-boss hidden>
                  {soul.image ? <IconWell image={soul.image} /> : <IconWell icon="combat" />}
                  <span>{soul.name}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="ck-sec" aria-labelledby={id('mi')}>
          <h3 className="ck-h3" id={id('mi')}>
            {s.quests}
          </h3>
          {step.quests.length > 0 ? (
            <>
              {/* Las dos frases desde el servidor, y el CSS elige: la isla ya no cambia el texto
                  al llegar, que pasaba de una línea a dos y bajaba la lista (SA-54). */}
              <p className="ck-q__howto">
                <span className="ck-nojs">{s.questsHowto}</span>
                <span className="ck-js">{p.questHowto}</span>
              </p>
              <ol className="ck-qs" role="list">
                {step.quests.map((quest) => (
                  <QuestRow key={quest.dofusId} quest={quest} n={step.n} places={places(quest)} />
                ))}
              </ol>
              {step.quests.some((quest) => quest.kind === 'optional') && (
                <HiddenLine kind="optional" />
              )}
            </>
          ) : (
            <p className="ck-muted">{s.noQuests}</p>
          )}
        </section>
      </div>
      <footer className="ck-foot">
        {step.n > 1 ? (
          <a className="ck-ghost hit-target" href={hrefOf(step.n - 1)} data-pick={step.n - 1}>
            {chevron('M10 3.5 5.5 8l4.5 4.5')}
            <span className="sr-only">{s.previous}: </span>
            {step.n - 1}
          </a>
        ) : (
          <span />
        )}
        <button
          type="button"
          className="ck-btn ck-complete"
          data-complete={step.n}
          disabled
          data-ck-wait
        >
          {p.complete(step.n)}
        </button>
        {step.n < last ? (
          <a className="ck-ghost hit-target" href={hrefOf(step.n + 1)} data-pick={step.n + 1}>
            <span className="sr-only">{s.next}: </span>
            {step.n + 1}
            {chevron('M6 3.5 10.5 8 6 12.5')}
          </a>
        ) : (
          <span />
        )}
      </footer>
    </article>
  )
}
