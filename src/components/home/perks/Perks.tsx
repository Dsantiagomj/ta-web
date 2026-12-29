import type { CSSProperties } from 'react'

import { ENTRAR } from '@/components/members/entrar/links'
import { PREMIUM_HREF } from '@/components/members/premium/PremiumLock'
import { StaticImg } from '@/components/site/StaticImg'
import { themeNames } from '@/components/theme-picker/strings'
import { PLANNER_HREF } from '@/lib/planner/client/strings'
import { PREMIUM_THEMES } from '@/lib/theme/premium-themes'
import { DEFAULT_THEME } from '@/lib/theme/theme'

import { GoLink } from '../GoLink'
import { guideShot, NEED } from '../scene-art'
import { SceneImg } from '../SceneImg'
import { homeStrings } from '../strings'

const s = homeStrings.perks
const c = s.compare

/** Dónde se queda el tirador: casi toda la página con Premium. */
const REST = 22

const Ad = ({ box }: { box?: boolean }) => (
  <div className={box ? 'perks__ad perks__ad--box' : 'perks__ad'}>{c.ad}</div>
)

/** La misma guía, como se ve gratis o con Premium. */
function Page({ premium }: { premium?: boolean }) {
  return (
    <div className="perks__page">
      <div className="perks__guide">
        {premium ? (
          <p className="perks__resume">
            <b>{c.resume[0]}</b>
            <span className="perks__btn">{c.resume[1]}</span>
          </p>
        ) : (
          <Ad />
        )}
        <p className="perks__title">{c.guide}</p>
        <p className="perks__step">
          <span className="spec__n">5</span>
          {c.step[0]}
          <strong>{c.step[1]}</strong>
          {c.step[2]}
        </p>
        <div className="perks__shot">
          <SceneImg art={guideShot('taberna')} sizes="(min-width: 64rem) 34vw, 92vw" />
          {premium && (
            <div className="perks__win">
              <small>{c.window[0]}</small>
              <b>{c.window[1]}</b>
              <span>{c.window[2]}</span>
              <i />
            </div>
          )}
        </div>
      </div>
      <div className="perks__side">
        <p className="perks__h">{premium ? c.team : c.character}</p>
        <ul>
          {(premium ? c.crew : c.alone).map(({ face, name, state, done }) => (
            <li key={face}>
              <span className="home-face">
                <StaticImg
                  src={`/img/game/cabezas/${face}.webp`}
                  width={64}
                  height={64}
                  loading="lazy"
                />
              </span>
              <span>
                <b>{name}</b>
                <small className={done ? 'is-done' : undefined}>{state}</small>
              </span>
            </li>
          ))}
        </ul>
        {premium ? (
          <>
            <p className="perks__h">{c.needs}</p>
            <p className="perks__need">
              <span className="perks__well">
                <StaticImg src={NEED.src} width={NEED.width} height={NEED.height} loading="lazy" />
              </span>
              <span>
                <b>{c.need[0]}</b> {c.need[1]}
              </span>
            </p>
          </>
        ) : (
          <Ad box />
        )}
      </div>
    </div>
  )
}

/**
 * «Juega con Premium» (docs/agents/design/home.md): la misma página gratis y con Premium, con un
 * tirador en medio; lo que da, y sus temas para probarlos aquí mismo. Quien ya tiene Premium no ve la
 * comparación ni nada que le venda (when-basic, when-premium). perks-ui.ts lo mueve.
 */
export function Perks() {
  return (
    <section
      className="home-sec perks"
      aria-labelledby="h-perks"
      data-home="perks"
      data-theme="ocre"
      data-mode="dark"
    >
      <div className="home-wrap perks__in">
        <div className="perks__txt">
          <h2 id="h-perks" className="home-h2">
            <span className="when-basic">{s.title}</span>
            <span className="when-premium">{s.mine.title}</span>
          </h2>
          <p className="home-lead when-basic">{s.lead}</p>
          <p className="home-lead when-premium">{s.mine.lead}</p>
          <div className="home-actions">
            <a className="home-btn when-basic" href={PREMIUM_HREF}>
              {s.see}
            </a>
            <GoLink className="when-out" href={ENTRAR.signUp}>
              {s.signUp}
            </GoLink>
            <a className="home-btn when-premium" href={PLANNER_HREF}>
              {s.mine.go}
            </a>
          </div>
          <p className="perks__free when-basic">{s.free}</p>
        </div>
        <div className="perks__compare when-basic" style={{ '--x': REST } as CSSProperties}>
          <div className="perks__layer" aria-hidden="true">
            <Page />
          </div>
          <div className="perks__cut" aria-hidden="true">
            <div className="perks__layer">
              <Page premium />
            </div>
          </div>
          <span className="perks__label perks__label--free" aria-hidden="true">
            {c.free}
          </span>
          <span className="perks__label perks__label--premium" aria-hidden="true">
            {c.premium}
          </span>
          <input type="range" min="0" max="100" defaultValue={REST} aria-label={c.label} />
          <span className="perks__handle" aria-hidden="true">
            <i>
              <svg viewBox="0 0 24 24">
                <path
                  d="M9 6 3 12l6 6M15 6l6 6-6 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </i>
          </span>
        </div>
        <ul className="perks__list" role="list">
          {s.list.map(([title, text], i) => (
            <li key={title} style={{ '--i': i } as CSSProperties}>
              <b>{title}</b>
              <span>{text}</span>
            </li>
          ))}
        </ul>
        <div className="perks__themes">
          <p>
            <b>{s.themes.title}</b> <span className="when-basic">{s.themes.try}</span>
            <span className="when-premium">{s.themes.pick}</span>
          </p>
          <div role="group" aria-label={s.themes.label}>
            <button type="button" className="when-basic" aria-pressed="true">
              <i data-theme={DEFAULT_THEME} data-mode="dark" />
              {s.themes.yours}
            </button>
            {PREMIUM_THEMES.map((theme) => (
              <button key={theme} type="button" aria-pressed="false" data-try-theme={theme}>
                <i data-theme={theme} data-mode="dark" />
                {themeNames[theme]}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
