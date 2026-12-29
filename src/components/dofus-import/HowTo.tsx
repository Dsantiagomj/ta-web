'use client'

import { useEffect, useRef, type ReactNode } from 'react'

import { StaticImg } from '@/components/site/StaticImg'

import { importStrings } from './import-strings'

const s = importStrings.howTo
const { game } = s

/** Un texto con lo que va entre «**» en negrita. */
const Rich = ({ children }: { children: string }) =>
  children.split('**').map((part, index) => (index % 2 ? <b key={index}>{part}</b> : part))

/**
 * Cómo hacer las capturas, con la ventana del juego dibujada: nunca una captura de un jugador. Cada
 * dibujo se mueve una vez, al llegar a él.
 */
export function HowTo() {
  const steps = useRef<HTMLOListElement>(null)
  // Lo que entra en la pantalla lo sabe el navegador.
  useEffect(() => {
    if (!steps.current || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) {
          if (!isIntersecting) continue
          target.setAttribute('data-on', '')
          observer.unobserve(target)
        }
      },
      { threshold: 0.6 },
    )
    for (const step of steps.current.children) observer.observe(step)
    return () => observer.disconnect()
  }, [])

  const drawings = [
    <Drawing key="open" name="open">
      <GameWindow tabs groups={game.groups} />
      <svg className="imp-cursor" viewBox="0 0 24 24">
        <path
          d="M5 2l14 11-6.5 1L16 21l-3 1.4L9.6 15 5 19z"
          fill="#fff"
          stroke="#111"
          strokeWidth="1.4"
        />
      </svg>
    </Drawing>,
    <Drawing key="shoot" name="shoot">
      <GameWindow tabs groups={[game.open]} rows={game.rows} />
      <i className="imp-flash" />
      <span className="imp-camera">
        <svg viewBox="0 0 24 24">
          <path
            d="M4 8h3l2-3h6l2 3h3v11H4z M15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </Drawing>,
    <Drawing key="drop" name="drop">
      <StaticImg src="/img/inicio/mini-isla-de-frigost.avif" loading="lazy" />
      {[0, 1, 2].map((n) => (
        <GameWindow key={n} tabs groups={[game.open]} rows={game.rows.slice(n * 3, n * 3 + 3)} />
      ))}
    </Drawing>,
  ]
  const tips = [
    <GameWindow key="closed" groups={game.groups.slice(0, 4)} />,
    <div key="achievements" className="imp-game imp-game--done">
      <p className="imp-game__title">{game.achievements}</p>
      <ul>
        {game.done.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </div>,
    <ul key="chain" className="imp-chain">
      {game.chain.map((name) => (
        <li key={name}>{name}</li>
      ))}
    </ul>,
  ]
  return (
    <div className="imp-below">
      <section aria-labelledby="imp-how-h">
        <h2 className="imp-h" id="imp-how-h">
          {s.title}
        </h2>
        <ol className="imp-steps" ref={steps}>
          {s.steps.map((step, index) => (
            <li key={step}>
              {drawings[index]}
              <p>
                <Rich>{step}</Rich>
              </p>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="imp-fewer-h">
        <h2 className="imp-h" id="imp-fewer-h">
          {s.fewer}
        </h2>
        <ul className="imp-tips">
          {s.fewerTips.map((tip, index) => (
            <li key={tip}>
              {/* Un dibujo: sus textos se cortan con él. */}
              <div className="imp-tips__art" aria-hidden="true" data-layout-lint-ignore="">
                {tips[index]}
              </div>
              <p>
                <Rich>{tip}</Rich>
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

/** Un dibujo: sus textos no se leen en voz alta y se cortan con él. */
const Drawing = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="imp-art" data-name={name} aria-hidden="true" data-layout-lint-ignore="">
    {children}
  </div>
)

type Entry = readonly [name: string, count: number]

function GameWindow({
  tabs = false,
  groups,
  rows = [],
}: {
  tabs?: boolean
  groups: readonly Entry[]
  rows?: readonly Entry[]
}) {
  return (
    <div className="imp-game">
      <p className="imp-game__title">{game.quests}</p>
      {tabs && (
        <p className="imp-game__tabs">
          {game.tabs.map((tab, index) => (
            <span key={tab} data-on={index === 1 ? '' : undefined}>
              {tab}
            </span>
          ))}
        </p>
      )}
      <ul>
        {groups.map(([name, count]) => (
          <li key={name} className="imp-game__group">
            <span>
              {name} ({count})
            </span>
            <i>{rows.length > 0 ? '−' : '+'}</i>
          </li>
        ))}
        {rows.map(([name, level]) => (
          <li key={name} className="imp-game__row">
            <span>{name}</span>
            <i>{game.level(level)}</i>
          </li>
        ))}
      </ul>
    </div>
  )
}
