import { PREMIUM_HREF, premiumStrings } from '@/components/members/premium/PremiumLock'
import { StaticImg } from '@/components/site/StaticImg'
import { Card } from '@/components/ui/Card'
import { plannerStrings } from '@/lib/planner/client/strings'

const r = plannerStrings.route
const IMG = '/img/planificador'

const strings = {
  tag: 'Ejemplo',
  title: 'Así se ve una ruta',
  picked: 'Con Dofus de los Hielos y Dofus Ébano elegidos.',
  once: 'Se hacen una sola vez',
  foot: 'Con Premium, la tuya lleva solo lo que le falta a tu personaje.',
}

interface SampleQuest {
  title: string
  level: number
  npc: string
  /** El archivo del personaje que la da y su ancho, con 168 de alto. */
  image: string
  width: number
  /** La piden los Hielos; si no, es un requisito. */
  asked: boolean
}

const JOURNEY: SampleQuest = {
  title: 'La tierra banquisa',
  level: 100,
  npc: 'Capitán Ardier',
  image: 'capitan-ardier',
  width: 79,
  asked: true,
}
const TOGETHER: SampleQuest[] = [
  {
    title: 'Las joyas de la corona',
    level: 140,
    npc: 'guardián de la mazmorra del Morsagüino Real',
    image: 'guardian-del-morsaguino',
    width: 82,
    asked: true,
  },
  {
    title: 'Los cazadores',
    level: 140,
    npc: 'Clyde Parker',
    image: 'clyde-parker',
    width: 71,
    asked: false,
  },
]

function QuestList({ quests }: { quests: SampleQuest[] }) {
  return (
    <ol className="lq__list" role="list">
      {quests.map((quest, index) => (
        <li key={quest.title} className="lq__item plan-row">
          <span className="lq__n" aria-hidden="true">
            {index + 1}
          </span>
          <span className="lq__npc" aria-hidden="true">
            <StaticImg src={`${IMG}/${quest.image}.webp`} width={quest.width} height={168} />
          </span>
          <div className="lq__txt">
            <p className="lq__t">{quest.title}</p>
            <p className="lq__k">{`${r.level(quest.level)} · ${quest.npc}`}</p>
            <p className="plan-row__m">
              {quest.asked ? (
                <span className="plan-for">
                  <StaticImg
                    src={`${IMG}/dofus-de-los-hielos.webp`}
                    width={66}
                    height={66}
                    alt={r.forDofus('Dofus de los Hielos')}
                  />
                </span>
              ) : (
                <span className="plan-tag">{r.requirement}</span>
              )}
            </p>
          </div>
        </li>
      ))}
    </ol>
  )
}

/**
 * Una ruta de ejemplo para quien no tiene Premium (AU-34; DESIGN.md, Dofus planner): escrita a
 * mano con misiones del juego y las clases de la ruta de verdad. Aquí no se leen los datos del
 * planificador: son de Premium.
 */
export function SampleRoute() {
  return (
    <section className="plan-ex" aria-labelledby="plan-sample-h">
      <p className="plan-ex__tag">{strings.tag}</p>
      <h2 className="lq__h" id="plan-sample-h">
        {strings.title}
      </h2>
      <p className="plan-hint">{strings.picked}</p>
      <div className="plan-ex__cut">
        <ol className="plan-stops" role="list">
          <Card as="li" className="plan-stop">
            <div className="plan-stop__h">
              <span className="plan-stop__n">{r.stop(1)}</span>
              <h3 className="plan-stop__t">Llanuras de Cania</h3>
            </div>
            <QuestList quests={[JOURNEY]} />
          </Card>
          <Card as="li" className="plan-stop plan-stop--dun">
            <div className="plan-stop__h">
              <span className="plan-stop__n">{r.stop(2)}</span>
              <h3 className="plan-stop__t">{r.together}</h3>
              <span className="plan-stop__c">{strings.once}</span>
            </div>
            <ul className="plan-runs" role="list">
              <li className="plan-run">
                <span className="plan-run__boss" aria-hidden="true">
                  <StaticImg src={`${IMG}/morsaguino-real.webp`} width={128} height={128} />
                </span>
                <div>
                  <p className="plan-run__t">Morsagüino Real</p>
                  <p className="plan-run__k">
                    {r.runLine(TOGETHER.length, TOGETHER.map((quest) => quest.title).join(', '))}
                  </p>
                </div>
              </li>
            </ul>
            <QuestList quests={TOGETHER} />
          </Card>
        </ol>
      </div>
      <div className="plan-ex__foot">
        <p>{strings.foot}</p>
        <a className="mb-btn mb-btn--primary" href={PREMIUM_HREF}>
          {premiumStrings.seePremium}
        </a>
      </div>
    </section>
  )
}
