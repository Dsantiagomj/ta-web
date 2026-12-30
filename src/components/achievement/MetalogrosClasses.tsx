// La misión de clase de una zona en /metalogros (docs/agents/design/achievements-dofus.md, Class quest):
// se toca una clase y sale su misión. Cada una va detrás de su botón y la enseña el CSS, sin
// JavaScript. Estilos en metalogros.css.

import { StaticImg } from '@/components/site/StaticImg'
import type { ClassQuest } from '@/lib/achievements/class-quests'
import { metalogrosStrings as s } from '@/lib/achievements/strings'

/** `name`: el de los botones, para que haya más de uno en /sistema. */
export function ClassQuests({ quests, name = 'clase' }: { quests: ClassQuest[]; name?: string }) {
  return (
    <section className="wm-class">
      <h3>{s.classQuest}</h3>
      <p>
        {/* Con Premium, de quién es la que ya está elegida (metalogros-class.ts). */}
        {s.classLead} <span className="wm-class__who">{s.classPick}</span>
      </p>
      <fieldset>
        <legend className="sr-only">{s.classLegend}</legend>
        {quests.map((quest) => [
          <label key={quest.slug} title={quest.name}>
            <input type="radio" name={name} value={quest.slug} aria-label={quest.name} />
            <StaticImg
              src={`/img/game/cabezas/${quest.slug}-hombre.webp`}
              width={64}
              height={64}
              loading="lazy"
            />
          </label>,
          <div key={quest.href} className="wm-class__q">
            <p>
              <b>{quest.title}</b>
              <small>{quest.name}</small>
            </p>
            <a href={quest.href}>{s.seeQuest}</a>
          </div>,
        ])}
      </fieldset>
    </section>
  )
}
