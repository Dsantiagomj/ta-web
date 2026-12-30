// Los logros de alineamiento en /metalogros (docs/agents/design/achievements-dofus.md, Metalogros index
// components, Bonta and Brakmar). Se elige la ciudad y cada logro se despliega con sus misiones. Lo que
// se ve lo decide el CSS según el botón marcado, así que va sin JavaScript. Estilos en metalogros.css.

import { StaticImg } from '@/components/site/StaticImg'
import { Disclosure } from '@/components/ui/Disclosure'
import { Picture } from '@/components/ui/Picture'
import type { IndexAchievement, IndexCity } from '@/lib/achievements/metalogros'
import { achievementPageStrings as page, metalogrosStrings as s } from '@/lib/achievements/strings'
import { CITY_FIGURES } from '@/lib/achievements/zone-figures'
import type { City } from '@/lib/guides/city-lists'

const CITIES: City[] = ['bonta', 'brakmar']

/** Lo que solo se ve con su ciudad elegida. */
const Of = ({ city, children }: { city: City; children: React.ReactNode }) => (
  <span data-of={city}>{children}</span>
)

/** Bonta o Brakmar. `data-figure`: quien la representa en el mapa (metalogros-map.ts). */
export function CityPicker({ name = 'ciudad' }: { name?: string }) {
  return (
    <fieldset className="wm-cities">
      <legend className="sr-only">{s.cityPick}</legend>
      {CITIES.map((city, index) => (
        <label key={city} data-city={city}>
          <input
            type="radio"
            name={name}
            value={city}
            defaultChecked={index === 0}
            data-figure={CITY_FIGURES[city]}
          />
          <span>
            <StaticImg src={`/img/game/ciudades/${city}.webp`} width={128} height={128} />
            {page.cities[city]}
          </span>
        </label>
      ))}
    </fieldset>
  )
}

function CityQuests({ city: { city, quests }, href }: { city: IndexCity; href: string }) {
  return (
    <div className="wm-quests" data-of={city}>
      <ol role="list">
        {quests.map(({ number, title, order, href, mark }, index) => (
          <li key={index} value={number} data-q={mark}>
            {number && <em aria-hidden="true">{number}</em>}
            <span className="wm-quests__t">
              {href ? <a href={href}>{title}</a> : title}
              {order && <small>{order}</small>}
            </span>
          </li>
        ))}
      </ol>
      <a className="wm-quests__see" href={href}>
        {s.seeAchievement}
      </a>
    </div>
  )
}

/** Un logro de alineamiento: al desplegarlo, las misiones de la ciudad elegida. */
export function CityGoal({ achievement, open }: { achievement: IndexAchievement; open?: boolean }) {
  const { name, href, icon, levels, rows, cities = [], order } = achievement
  return (
    <li className="wm-goal wm-goal--city" data-levels={levels?.join('-')}>
      <Disclosure
        open={open}
        data-logro={rows}
        data-order={order && ''}
        summaryClassName="wm-goal__s"
        summary={
          <>
            <span className="wm-goal__i" aria-hidden="true">
              {icon && <Picture image={icon} alt="" />}
            </span>
            <span className="wm-goal__t">
              <b>{name}</b>
              <small className="wm-goal__m">
                {cities.map(({ city, meta }) => (
                  <Of key={city} city={city}>
                    {meta}
                  </Of>
                ))}
              </small>
            </span>
          </>
        }
      >
        {cities.map((city) => (
          <CityQuests key={city.city} city={city} href={href!} />
        ))}
      </Disclosure>
    </li>
  )
}

/** Los logros de las órdenes: de cada uno basta con la misión de la tuya. */
export function CityOrders({ achievements }: { achievements: IndexAchievement[] }) {
  return (
    <>
      <header className="wm-orders">
        <h3>
          {CITIES.map((city) => (
            <Of key={city} city={city}>
              {page.cityOrders(page.cities[city])}
            </Of>
          ))}
        </h3>
        <p>
          {CITIES.map((city) => (
            <Of key={city} city={city}>
              {s.cityGods[city]}
            </Of>
          ))}
        </p>
      </header>
      <ul className="wm-goals" role="list">
        {achievements.map((achievement) => (
          <CityGoal key={achievement.name} achievement={achievement} />
        ))}
      </ul>
    </>
  )
}
