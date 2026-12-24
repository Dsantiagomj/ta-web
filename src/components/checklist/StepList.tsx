import { Fragment } from 'react'

import { Checkbox } from '@/components/ui/Checkbox'
import { EmptyState } from '@/components/ui/EmptyState'
import type { StepView } from '@/lib/checklists/page'
import { stepSections } from '@/lib/checklists/page'
import { stepPagePath } from '@/lib/checklists/step-url'
import { checklistPageStrings as s } from '@/lib/checklists/strings'

import { progressStrings as p } from './progress-strings'

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * Lo que cierra el paso y dónde se cierra, en una línea de texto bajo su zona: «Se cierra en
 * el 94 · cierra el 82». Sin píldoras: cuatro pesaban más que el nombre del paso.
 */
function ClosesLine({ step }: { step: StepView }) {
  const parts = [
    step.closedBy && { kind: 'stop', text: s.closedIn(step.closedBy) },
    step.closes.length > 0 && { kind: 'done', text: s.closesAll(step.closes) },
  ].filter((part): part is { kind: string; text: string } => Boolean(part))
  if (!parts.length) return null
  return (
    <span className="ck-row__rel">
      {parts.map((part, index) => (
        <Fragment key={part.kind}>
          {index > 0 && ' · '}
          <span className={`ck-row__${part.kind}`}>
            {index === 0 ? capitalized(part.text) : part.text}
          </span>
        </Fragment>
      ))}
    </span>
  )
}

/** La fila de un paso en la lista: su casilla, su número, su nombre y su zona. */
function StepRow({ step, slug, onPage }: { step: StepView } & Omit<StepListProps, 'steps'>) {
  return (
    <li
      className="ck-row"
      // El destino de #paso-N mientras ese paso no está en la página.
      {...(step.n !== onPage && { id: `paso-${step.n}` })}
      data-n={step.n}
      data-search={step.search}
    >
      <Checkbox
        className="ck-js"
        data-step-check={step.n}
        disabled
        data-ck-wait
        aria-label={p.stepDone(step.n)}
      />
      <a className="ck-row__b" href={stepPagePath(slug, step.n)} rel="nofollow" data-pick={step.n}>
        <span className="ck-row__n">{step.n}</span>
        <span className="ck-row__x">
          <span className="ck-row__t">{step.label}</span>
          {step.zone && <span className="ck-row__z">{step.zone}</span>}
          <ClosesLine step={step} />
        </span>
      </a>
    </li>
  )
}

interface StepListProps {
  steps: StepView[]
  slug: string
  /** El paso que la página ya lleva entero: el primero, o ninguno si no se pudo leer. */
  onPage?: number | null
}

/**
 * Los pasos de la lista, en sus tramos («Nivel 1 a 20 · Incarnam»): cada tramo con su título y
 * su lista. Sin tramos, la lista de siempre. La numeración es la de toda la checklist.
 */
function StepRows({ steps, ...row }: StepListProps) {
  const rows = (list: StepView[]) =>
    list.map((step) => <StepRow key={step.stepId} step={step} {...row} />)
  return stepSections(steps).map(({ section, steps: list }) => {
    if (!section) {
      return (
        <ol key="sin-tramo" className="ck-rows" role="list" aria-label={s.stepsLabel}>
          {rows(list)}
        </ol>
      )
    }
    const id = `ck-tramo-${list[0].n}`
    return (
      <section key={id} className="ck-tramo" aria-labelledby={id}>
        <h3 className="ck-tramo__h" id={id}>
          {section.title}
        </h3>
        {section.intro && <p className="ck-tramo__intro">{section.intro}</p>}
        <ol className="ck-rows" role="list" aria-labelledby={id}>
          {rows(list)}
        </ol>
      </section>
    )
  })
}

/**
 * La lista de pasos del Diario: cada uno enlaza su página, para quien navega sin JavaScript; con
 * ella, la isla lo abre al lado.
 */
export function StepList({ steps, slug, onPage = 1 }: StepListProps) {
  return (
    <div className="ck-list">
      <div className="ck-seg ck-filter ck-js" role="group" aria-label={p.filterLabel}>
        {(['todo', 'done', 'all'] as const).map((filter) => (
          <button
            key={filter}
            type="button"
            className="ck-seg__b"
            aria-pressed={filter === 'all'}
            data-ck-f={filter}
            disabled
            data-ck-wait
          >
            {p.filters[filter]}{' '}
            <span className="ck-seg__c" data-ck-fc={filter}>
              {filter === 'done' ? 0 : steps.length}
            </span>
          </button>
        ))}
      </div>
      <p className="sr-only" role="status" data-ck-status />
      <StepRows steps={steps} slug={slug} onPage={onPage} />
      <EmptyState data-ck-empty hidden />
    </div>
  )
}
