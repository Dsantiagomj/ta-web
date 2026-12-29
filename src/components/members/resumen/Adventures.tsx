'use client'

import Link from 'next/link'
import type { CSSProperties } from 'react'

import { SceneImg } from '@/components/home/SceneImg'
import { ArrowIcon } from '@/components/site/icons'
import { Bone } from '@/components/ui/Skeleton'
import type { Adventure } from '@/lib/members/adventures'

import { useLastUsed } from '../room/use-last-used'
import { adventuresStrings as s } from './adventures-strings'
import type { Story } from './stories'
import { useAdventures, type KnownAdventures } from './use-adventures'

/** Las que se proponen a quien no ha empezado ninguna. */
const STARTS = 3

function Card({ story, adventure }: { story: Story; adventure?: Adventure }) {
  const { name, place, who } = story
  const { pct = 0, step } = adventure ?? {}
  const go = !adventure ? s.start : pct === 100 ? s.open : step ? s.goStep(step) : s.go
  return (
    <li>
      {/* `<a>` y no `Link`: carga entera a propósito (DESIGN.md, Motion) */}
      <a className="rs-story" href={step ? `${story.href}#paso-${step}` : story.href}>
        <span className="rs-story__art" aria-hidden="true">
          {place && (
            <SceneImg
              art={place}
              className="rs-story__place"
              sizes="(min-width: 60rem) 60vw, 150vw"
            />
          )}
          {who && <SceneImg art={who} className="rs-story__who" />}
        </span>
        <b className="rs-story__name">{name}</b>
        {adventure && (
          <>
            <span className="rs-story__pct">{pct === 100 ? s.done : s.pct(pct)}</span>
            <span className="rs-story__bar" aria-hidden="true">
              <i style={{ '--ratio': pct / 100 } as CSSProperties} />
            </span>
          </>
        )}
        <span className="rs-story__go">
          {go}
          <ArrowIcon />
        </span>
      </a>
    </li>
  )
}

/** «Las aventuras de …» (DESIGN.md, `/cuenta`): por dónde va con quien juegas, o por dónde empezar. */
export function Adventures({
  people,
  stories,
  known,
}: {
  /** Los personajes de la cuenta, el principal primero; el provisional, sin nombre. */
  people: readonly { id: string; name: string | null }[]
  stories: readonly Story[]
  known: KnownAdventures | null
}) {
  const { activeId } = useLastUsed()
  const who = people.find(({ id }) => id === activeId) ?? people[0]
  const { state, retry } = useAdventures(who?.id, known)
  const started = Array.isArray(state)
    ? state.flatMap((adventure) => {
        const story = stories.find(({ slug }) => slug === adventure.slug)
        return story ? [{ story, adventure }] : []
      })
    : []
  const cards: { story: Story; adventure?: Adventure }[] =
    started.length > 0 ? started : stories.slice(0, STARTS).map((story) => ({ story }))
  const name = who?.name ?? null
  if (stories.length === 0) return null
  return (
    <section className="mb-part" aria-labelledby="resumen-aventuras">
      <div className="mb-part__head">
        <h2 className="mb-h2 rs-long" id="resumen-aventuras">
          {Array.isArray(state) && started.length === 0 ? s.where(name) : s.of(name)}
        </h2>
        <Link className="mb-part__all" href="/checklists">
          {s.all}
        </Link>
      </div>
      {state === 'failed' ? (
        <div className="rs-empty" role="status">
          <p>{s.failed}</p>
          <button type="button" className="mb-btn mb-btn--secondary mb-btn--sm" onClick={retry}>
            {s.retry}
          </button>
        </div>
      ) : state === undefined ? (
        <div className="rs-stories" data-count="2" role="status">
          <span className="sr-only">{s.reading}</span>
          <Bone className="rs-story" />
          <Bone className="rs-story" />
        </div>
      ) : (
        // Con otro personaje, las tarjetas entran de nuevo.
        <ul className="rs-stories" key={who?.id} data-count={cards.length}>
          {cards.map((card) => (
            <Card key={card.story.slug} {...card} />
          ))}
        </ul>
      )}
    </section>
  )
}
