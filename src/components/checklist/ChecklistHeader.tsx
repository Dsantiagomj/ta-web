import { Fragment } from 'react'

import { Picture } from '@/components/ui/Picture'
import { UpdatedDate } from '@/components/ui/UpdatedDate'
import type { ChecklistView, RoadStopView } from '@/lib/checklists/page'
import { checklistPageStrings as s } from '@/lib/checklists/strings'

import { eggStyle } from './egg-style'

/** Los Dofus de un paso del camino, cada uno enlazando su paso: «A y B». */
function RoadNames({ stop }: { stop: RoadStopView }) {
  return stop.dofus.map((dofus, index) => (
    <Fragment key={index}>
      {index > 0 && s.road.and}
      <a href={`#paso-${stop.n}`} data-pick={stop.n}>
        {dofus.name}
      </a>
    </Fragment>
  ))
}

/**
 * El huevo del Dofus en la cabecera, sin marco, con el brillo de su color. Sin un solo Dofus
 * (el rush), el siguiente del camino: el servidor pinta el primero y la isla enseña el que toca
 * (road-ui.ts), con la línea que lo nombra.
 */
export function ChecklistHeader({
  view,
  updated,
}: {
  view: Pick<ChecklistView, 'egg' | 'title' | 'description' | 'road' | 'roadInHeader'>
  /** La fecha en que Torre cambió la checklist: «Actualizado el …» bajo su descripción. */
  updated?: string | null
}) {
  // Una checklist de un solo Dofus enseña su huevo; su camino va solo en la franja.
  const road = view.roadInHeader ? view.road : undefined
  const last = road?.at(-1)
  return (
    <header className="ck-head" {...(road && { 'data-road-hero': '' })}>
      <span className={road ? 'ck-egg ck-egg--road' : 'ck-egg'} aria-hidden="true">
        {view.egg && <Picture image={view.egg} alt="" priority />}
        {road?.map((stop, index) => (
          <span className="ck-rh" data-road-egg={index} hidden={index > 0} key={stop.stepId}>
            {stop.dofus.map((dofus, at) => (
              <span className="ck-rh__e" style={eggStyle(dofus.color)} key={at}>
                {dofus.egg && <Picture image={dofus.egg} alt="" priority={index === 0} />}
              </span>
            ))}
          </span>
        ))}
      </span>
      <div>
        <h1 className="ck-head__t">{view.title}</h1>
        <p className="ck-head__m">{view.description}</p>
        <UpdatedDate value={updated} className="ck-head__updated" />
        {road?.map((stop, index) => (
          <p className="ck-head__road" data-road-line={index} hidden={index > 0} key={stop.stepId}>
            {s.road.next}
            <RoadNames stop={stop} />
            {s.road.at(stop.n)}
          </p>
        ))}
        {last && (
          <p className="ck-head__road" data-road-line="end" hidden>
            {s.road.done}
            <RoadNames stop={last} />
            {s.road.last(last.dofus.length > 1)}
          </p>
        )}
      </div>
    </header>
  )
}
