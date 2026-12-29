import type { CSSProperties } from 'react'

import { landscape, worldArt } from '@/components/home/scene-art'
import { StaticImg } from '@/components/site/StaticImg'
import { ArrowIcon } from '@/components/site/icons'
import { ChevronIcon } from '@/components/ui/ChevronIcon'
import { WORLD } from '@/components/home/world/views'
import type { ChecklistRoute, ChecklistRoutes } from '@/lib/checklists/routes'
import { stepPlace } from '@/lib/checklists/step-place'
import { checklistIndexStrings } from '@/lib/checklists/strings'

import type { CastMember } from '../windows/cast'
import { FRAME, mapSpots } from './map-spot'
import { teamText as t } from './team-text'

const s = checklistIndexStrings.team

type Vars = CSSProperties & Record<`--${string}`, string | number>

/** El ejemplo: quién y por qué parte de la checklist va. */
type Extra = readonly [figure: string, name: string, part: number]
const TEAM: readonly Extra[] = [
  ['ocra-mujer', 'Lin', 0.4],
  ['sadida-mujer', 'Nara', 0.45],
  ['yopuka-hombre', 'Brok', 0.09],
  ['hipermago-hombre', 'Vael', 0.34],
]
const FRIENDS: readonly Extra[] = [
  ['ocra-mujer', 'Lin', 0.4],
  ['steamer-hombre', 'Tomo', 0.14],
  ['aniripsa-mujer', 'Iria', 0.25],
  ['pandawa-hombre', 'Kaz', 0.03],
]
/** El ancho de cada figura del ejemplo; todas miden 704 de alto. */
const WIDTHS: Record<string, number> = {
  'ocra-mujer': 278,
  'sadida-mujer': 213,
  'yopuka-hombre': 226,
  'hipermago-hombre': 214,
  'steamer-hombre': 230,
  'aniripsa-mujer': 335,
  'pandawa-hombre': 220,
}
/** La del ejemplo, si está Publicada; si no, la primera con pasos. */
const SAMPLE = 'checklist-silvestre'
/** Los pasos que pasan por la ventanita de «Encima del juego». */
const OVERLAY_STEPS = 3

interface Going {
  figure: string
  name: string
  n: number
  step: string
  pct: number
  spot: [number, number]
}

function going(route: ChecklistRoute, people: readonly Extra[]): Going[] {
  const steps = route.steps ?? []
  const at = people.map(([, , part]) => Math.max(1, Math.round(steps.length * part)))
  const spots = mapSpots(at.map((n) => stepPlace(steps[n - 1]!)))
  return people.map(([figure, name], i) => ({
    figure,
    name,
    n: at[i]!,
    step: steps[at[i]! - 1]!.name,
    pct: Math.round(((at[i]! - 1) / steps.length) * 100),
    spot: spots[i]!,
  }))
}

const Body = ({ figure }: { figure: string }) => (
  <StaticImg
    src={`/img/game/cuerpos/${figure}.avif`}
    width={WIDTHS[figure]}
    height={704}
    alt=""
    loading="lazy"
  />
)

const Figure = ({ one, index }: { one: Going; index: number }) => (
  <div
    className="tmap__q"
    style={{ '--i': index, '--x': `${one.spot[0]}%`, '--y': `${one.spot[1]}%` } as Vars}
  >
    <Body figure={one.figure} />
    <span>
      <b>{one.name}</b> <i>{t.at(one.n)}</i>
    </span>
  </div>
)

const Row = ({ one, you }: { one: Going; you: boolean }) => (
  <li>
    <StaticImg
      src={`/img/game/cabezas/${one.figure}.webp`}
      width={64}
      height={64}
      alt=""
      loading="lazy"
    />
    <span>
      <b>{one.name}</b> {you && <em>{s.you}</em>}
      <small>{t.step(one.n, one.step)}</small>
    </span>
    <i>{t.pct(one.pct)}</i>
  </li>
)

/**
 * «La misma checklist, con todo tu equipo» (docs/agents/design/checklists.md): lo que Premium añade a
 * las checklists, sobre el mapa del juego, en la única sección de /checklists que habla de ello. El
 * servidor pinta un ejemplo con pasos de verdad; team-ui.ts cambia de vista y, con Premium y
 * personajes a medias, team-real.ts pone a los suyos.
 */
export function Team({ cast, routes }: { cast: readonly CastMember[]; routes: ChecklistRoutes }) {
  const roads = cast.flatMap((member) => {
    const route = routes[member.entry.slug]
    return member.entry.href && route?.steps?.length ? [{ member, route }] : []
  })
  const sample = roads.find(({ member }) => member.entry.slug === SAMPLE) ?? roads[0]
  if (!sample) return null
  const { member, route } = sample
  const { href } = member.entry
  const steps = route.steps!
  const views = [
    { key: 'equipo', people: going(route, TEAM), ...s.team },
    { key: 'grupo', people: going(route, FRIENDS), ...s.group },
    { key: 'encima', people: [], ...s.overlay },
  ]
  const from = Math.max(0, Math.min(views[0]!.people[0]!.n - 1, steps.length - OVERLAY_STEPS))
  const place = landscape('frigost')
  const width = (WORLD.width / FRAME.width) * 100
  return (
    <section className="tmap" aria-labelledby="tmap-t" data-team="" data-view="equipo">
      <div className="tmap__top">
        <h2 id="tmap-t" className="ck-h2">
          <span className="tmap-sample">{s.title}</span>
          <span className="tmap-real">{s.titleReal}</span>
        </h2>
        <p className="ck-sub tmap-basic">{s.lead}</p>
        <p className="ck-sub tmap-premium" data-team-lead="">
          {s.leadEmpty}
        </p>
      </div>
      <div className="tmap__txt">
        {views.map(({ key, name, text, people, go }, i) => (
          <div key={key} className="tmap__t">
            <h3>
              <button
                type="button"
                aria-expanded={i === 0}
                aria-controls={`tmap-${key}`}
                data-view-of={key}
              >
                {name}
                <ChevronIcon />
              </button>
            </h3>
            <div className="tmap__d" id={`tmap-${key}`}>
              <div>
                <p>{text}</p>
                {people.length > 0 && (
                  <ul className="tmap__l" role="list" data-list={key}>
                    {people.map((one, n) => (
                      <Row key={one.name} one={one} you={n === 0} />
                    ))}
                  </ul>
                )}
                {key === 'equipo' && (
                  // eslint-disable-next-line @next/next/no-html-link-for-pages -- carga entera a propósito (DESIGN.md, Motion)
                  <a className="tmap__rest" href="/cuenta" hidden data-rest="" />
                )}
                <a className="tmap__go tmap-premium" href={href} data-team-go="">
                  {go}
                  <ArrowIcon />
                </a>
              </div>
            </div>
          </div>
        ))}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- carga entera a propósito (DESIGN.md, Motion) */}
        <a className="tmap__btn tmap-basic" href="/premium">
          {s.premium}
        </a>
      </div>
      <div className="tmap__m" aria-hidden="true" data-stage="">
        <div className="tmap__cam">
          <StaticImg
            {...worldArt}
            className="tmap__world"
            sizes="(min-width: 64rem) 65vw, 110vw"
            alt=""
            loading="lazy"
            style={
              {
                '--l': `${(-FRAME.x / FRAME.width) * 100}%`,
                '--t': `${(-FRAME.y / FRAME.height) * 100}%`,
                '--w': `${width}%`,
              } as Vars
            }
          />
          {views.slice(0, 2).map(({ key, people }) => (
            <div key={key} className="tmap__g" data-map={key}>
              {people.map((one, i) => (
                <Figure key={one.name} one={one} index={i} />
              ))}
            </div>
          ))}
        </div>
        <div className="tmap__zone">
          <StaticImg {...place} sizes="(min-width: 64rem) 65vw, 110vw" alt="" loading="lazy" />
          <div className="tmap__q">
            <Body figure={TEAM[0]![0]} />
          </div>
        </div>
        <div className="tmap__v">
          <p>
            <b>{member.name}</b>
            <span>{t.pct(views[0]!.people[0]!.pct)}</span>
          </p>
          <div>
            {steps.slice(from, from + OVERLAY_STEPS).map(({ name, zone }, i) => (
              <div key={from + i} className="tmap__s" style={{ '--i': i } as Vars}>
                <i>
                  <svg viewBox="0 0 16 16">
                    <path d="M3.5 8.6l3 3 6-7.2" />
                  </svg>
                </i>
                <span>
                  <b>{s.step(from + i + 1)}</b>
                  <small>{name}</small>
                  {zone && <em>{zone}</em>}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
