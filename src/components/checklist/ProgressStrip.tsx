import { Picture } from '@/components/ui/Picture'
import { ProgressTrack } from '@/components/ui/ProgressBar'
import type { ChecklistView, RoadStopView } from '@/lib/checklists/page'
import { checklistPageStrings as s } from '@/lib/checklists/strings'

import { eggStyle } from './egg-style'
import { chevron } from './icons'
import { progressStrings as p } from './progress-strings'

/** «Dofus del camino»: los Dofus que dan sus pasos, con su paso; la isla enciende los conseguidos. */
function RoadRow({ road }: { road: RoadStopView[] }) {
  return (
    <div className="ck-road">
      <p className="ck-road__h" id="ck-road-h">
        {s.road.title}
      </p>
      <ol className="ck-road__list" aria-labelledby="ck-road-h">
        {road.map((stop, index) => (
          <li
            className="ck-road__stop"
            data-road-stop={index}
            data-road-step={stop.stepId}
            key={stop.stepId}
          >
            <a
              className="ck-road__a hit-target"
              href={`#paso-${stop.n}`}
              data-pick={stop.n}
              aria-label={s.road.stop(
                stop.dofus.map((dofus) => dofus.name),
                stop.n,
              )}
            >
              <span className="ck-road__eggs" aria-hidden="true">
                {stop.dofus.map((dofus, at) => (
                  <span className="ck-road__egg" style={eggStyle(dofus.color)} key={at}>
                    {dofus.egg && <Picture image={dofus.egg} alt="" />}
                  </span>
                ))}
              </span>
              <span className="ck-road__n" aria-hidden="true">
                {stop.n}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </div>
  )
}

/**
 * La franja del progreso: el porcentaje, la barra, los pasos hechos y «Siguiente». La pinta la
 * isla con lo guardado en el navegador; sin JavaScript no sale.
 */
export function ProgressStrip({ view }: { view: ChecklistView }) {
  return (
    <div className="ck-strip ck-js">
      <div className="ck-prog">
        <span className="ck-pct" data-ck-pct aria-hidden="true">
          {p.pct(0)}
        </span>
        {/* En tanto por ciento, no en pasos: cada paso pesa lo suyo y sus misiones suman sueltas. */}
        <ProgressTrack
          className="ck-bar"
          label={p.barLabel(view.name)}
          value={0}
          max={100}
          data-ck-bar
        />
        <span className="ck-prog__s">
          <b data-ck-sdone>0</b>/{view.steps.length} {p.steps}
        </span>
      </div>
      <button type="button" className="ck-btn ck-next" data-ck-next disabled data-ck-wait>
        {p.next} <span data-ck-next-n>1</span>
        {chevron('M6 3.5 10.5 8 6 12.5')}
      </button>
      {/* «Encima del juego» (checklist-encima): vacío en la página ISR; el botón de la cuenta lo
          llena solo con Premium. */}
      <span className="ck-encima" data-overlay-checklist={view.slug} />
      {view.road && <RoadRow road={view.road} />}
    </div>
  )
}
