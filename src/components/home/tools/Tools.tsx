import type { ReactNode } from 'react'

import { BOARD, TRADES } from '@/components/site/account-links'
import { cx } from '@/components/ui/cx'
import { GAMES_PATH } from '@/lib/games/path'
import { PLANNER_HREF } from '@/lib/planner/client/strings'

import { GoLink } from '../GoLink'
import { landscape, npc, type Npc, placeArt, type SceneArt } from '../scene-art'
import { SceneImg } from '../SceneImg'
import { homeStrings } from '../strings'
import { OverlayScene } from './scenes/OverlayScene'
import { BoardScene, GamesScene, ImportScene, PlannerScene, TradesScene } from './scenes/scenes'

const s = homeStrings.tools

type Key = keyof typeof s.items

interface Tool {
  key: Key
  tag: keyof typeof s.tag
  href: string
  /** Adónde va quien ya tiene Premium, si no es al mismo sitio. */
  member?: string
  /** El sitio y el personaje de su propio ejemplo, detrás del escenario. */
  land: SceneArt
  who: Npc
  scene: ReactNode
}

/** De la más visitada a la menos (Umami, leído el 2026-12-28), y al final las que no tienen página propia. */
const TOOLS: Tool[] = [
  {
    key: 'planner',
    tag: 'premium',
    href: PLANNER_HREF,
    land: placeArt('entrada-guino'),
    who: 'chamanguino',
    scene: <PlannerScene />,
  },
  {
    key: 'games',
    tag: 'free',
    href: GAMES_PATH,
    land: landscape('feria'),
    who: 'trool',
    scene: <GamesScene />,
  },
  {
    key: 'board',
    tag: 'account',
    href: BOARD,
    land: landscape('anutropia'),
    who: 'nidas',
    scene: <BoardScene />,
  },
  {
    key: 'overlay',
    tag: 'premium',
    href: '/premium',
    member: '/metalogros',
    land: landscape('pandala'),
    who: 'chonayu',
    scene: <OverlayScene />,
  },
  {
    key: 'trades',
    tag: 'account',
    href: TRADES,
    land: landscape('isla-otomai'),
    who: 'otomai',
    scene: <TradesScene />,
  },
  {
    key: 'import',
    tag: 'premium',
    href: '/premium',
    member: '/cuenta/importar',
    land: landscape('kerubim'),
    who: 'kerubim',
    scene: <ImportScene />,
  },
]

const Again = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path
      d="M13 8a5 5 0 1 1-1.6-3.7M13 2v3h-3"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

const PauseOrResume = () => (
  <>
    <svg className="is-pause" viewBox="0 0 16 16" aria-hidden="true">
      <path fill="currentColor" d="M4 3h3v10H4zM9 3h3v10H9z" />
    </svg>
    <svg className="is-resume" viewBox="0 0 16 16" aria-hidden="true">
      <path fill="currentColor" d="M5 2.8v10.4L13 8z" />
    </svg>
  </>
)

/** Las cuentas abiertas a todos y las rutas del tablero y los intercambios encendidas en este entorno. */
interface Open {
  planner: boolean
  places: readonly string[]
}

/** Las que se enseñan: la que no está abierta a todos, no. */
export function openTools({ planner, places }: Open) {
  const open = (key: Key) =>
    key === 'games' ||
    (key === 'board'
      ? places.includes(BOARD)
      : key === 'trades'
        ? places.includes(TRADES)
        : planner)
  return TOOLS.filter(({ key }) => open(key))
}

/**
 * Las herramientas en un escenario (docs/agents/design/home.md): una pestaña por cada una y su
 * escena, que tools-ui.ts anima y va pasando sola mientras se ve.
 */
export function Tools(props: Open) {
  const tools = openTools(props)
  return (
    <section className="home-sec tools" aria-labelledby="h-tools" data-home="tools" data-tour="on">
      {/* Adonde bajan las cartas del hero; tools-ui.ts abre la suya. */}
      {tools.map(({ key }) => (
        <i key={key} id={`t-${key}`} className="tools__at" />
      ))}
      <div className="home-wrap tools__head">
        <h2 id="h-tools" className="home-h2 rv">
          {s.title}
        </h2>
        <button type="button" className="tools__pause" data-pause={s.pause} data-resume={s.resume}>
          <PauseOrResume />
          <span>{s.pause}</span>
        </button>
      </div>
      <div className="tools__world">
        <div className="tools__land" aria-hidden="true" data-depth="-14">
          {tools.map(({ key, land }, i) => (
            <SceneImg
              key={key}
              art={land}
              sizes="(min-width: 64rem) 104vw, 300vw"
              later={i > 0}
              data-of={key}
              data-on={i ? undefined : ''}
            />
          ))}
        </div>
        <div className="home-wrap tools__in">
          <div
            className="tools__tabs"
            role="tablist"
            aria-labelledby="h-tools"
            aria-orientation="vertical"
          >
            <i className="tools__pill" aria-hidden="true">
              <i />
            </i>
            {tools.map(({ key, tag }, i) => (
              <button
                key={key}
                type="button"
                role="tab"
                id={`tl-${key}`}
                aria-controls={`tlp-${key}`}
                aria-selected={!i}
                tabIndex={i ? -1 : 0}
              >
                <span>{s.items[key].name}</span>
                <small className={tag === 'premium' ? 'is-premium' : undefined}>{s.tag[tag]}</small>
              </button>
            ))}
          </div>
          <div className="tools__cast" aria-hidden="true" data-depth="22">
            {tools.map(({ key, who }, i) => (
              <SceneImg
                key={key}
                art={npc(who)}
                later={i > 0}
                data-of={key}
                data-on={i ? undefined : ''}
              />
            ))}
          </div>
          <div className="tools__stage" data-tilt="3">
            {tools.map(({ key, href, member, scene }, i) => {
              const { text, go, member: memberGo } = s.items[key]
              return (
                <div
                  key={key}
                  className="tools__panel"
                  role="tabpanel"
                  id={`tlp-${key}`}
                  aria-labelledby={`tl-${key}`}
                  data-on={i ? undefined : ''}
                >
                  <div className="tools__scene" data-scene={key} aria-hidden={key !== 'overlay'}>
                    {scene}
                  </div>
                  <div className="tools__foot">
                    <p>{text}</p>
                    <button type="button" className="tools__again" aria-label={s.again}>
                      <Again />
                    </button>
                    {member && (
                      <GoLink className="when-premium" href={member}>
                        {memberGo}
                      </GoLink>
                    )}
                    <GoLink className={cx(member && 'when-basic')} href={href}>
                      {go}
                    </GoLink>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
