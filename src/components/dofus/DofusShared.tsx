'use client'

import { useState } from 'react'
import { flushSync } from 'react-dom'

import { ArrowIcon } from '@/components/site/icons'
import { smoothUpdate } from '@/components/ui/view-transition'
import type { IndexDofus } from '@/lib/dofus-guides/index-view'
import { isShared, type SharedDungeon } from '@/lib/dofus-guides/shared-dungeons'

import { dofusIndexIslandStrings as s } from './index-island-strings'

export type SharedDofus = Pick<IndexDofus, 'name' | 'slug' | 'href' | 'egg'>

const Egg = ({ src }: { src: string | undefined }) =>
  // eslint-disable-next-line @next/next/no-img-element -- huevo ya convertido
  src ? <img src={src} width={128} height={128} alt="" loading="lazy" decoding="async" /> : null

/** El jefe de cuerpo entero o, si no está dibujado, su imagen del juego, más pequeña. */
function Boss({ figure, image }: SharedDungeon) {
  const src = figure ?? image
  return (
    <span className="dshare__boss" data-small={figure ? undefined : ''} aria-hidden="true">
      {src && (
        // eslint-disable-next-line @next/next/no-img-element -- archivo ya convertido
        <img src={src} width={400} height={400} alt="" loading="lazy" decoding="async" />
      )}
    </span>
  )
}

/**
 * «¿Vas por varios a la vez?» (DESIGN.md, Dofus guides index): los jefes de las mazmorras que piden
 * varios Dofus, y los botones para dejar solo las que comparten los elegidos. Empiezan todos
 * elegidos; sin JavaScript se ven todas.
 */
export function DofusShared({
  dofus,
  dungeons,
  planner,
}: {
  dofus: SharedDofus[]
  dungeons: SharedDungeon[]
  /** El planificador, si está abierto a todos (plannerOpen). */
  planner?: string
}) {
  const [picked, setPicked] = useState<ReadonlySet<string>>(
    () => new Set(dofus.map(({ slug }) => slug)),
  )
  const bySlug = new Map(dofus.map((one) => [one.slug, one]))
  const count = dungeons.filter((dungeon) => isShared(dungeon, picked)).length

  function toggle(slug: string) {
    const next = new Set(picked)
    if (!next.delete(slug)) next.add(slug)
    smoothUpdate(() => flushSync(() => setPicked(next)), 'guias-dofus')
  }

  return (
    <section className="dshare" aria-labelledby="dofus-varios">
      <div className="dshare__head">
        <h2 id="dofus-varios" className="dgal__h">
          {s.sharedTitle}
        </h2>
        <p className="dshare__lead">{s.sharedLead}</p>
        <div className="dshare__pick" role="group" aria-label={s.sharedPick}>
          {dofus.map(({ slug, name, egg }) => (
            <button
              key={slug}
              type="button"
              aria-pressed={picked.has(slug)}
              onClick={() => toggle(slug)}
            >
              <Egg src={egg} />
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="dshare__scene">
        <div className="dshare__place" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element -- archivo estático ya en AVIF */}
          <img
            src="/img/inicio/lugar-nidas-900.avif"
            srcSet="/img/inicio/lugar-nidas-900.avif 900w, /img/inicio/lugar-nidas-1600.avif 1600w"
            sizes="100vw"
            alt=""
            loading="lazy"
            decoding="async"
          />
        </div>
        <ul className="dshare__list" role="list">
          {dungeons.map((dungeon) => (
            <li key={dungeon.id} className="dshare__one" hidden={!isShared(dungeon, picked)}>
              <Boss {...dungeon} />
              <div className="dshare__who">
                <h3>{dungeon.name}</h3>
                {dungeon.dofus.map((slug) => {
                  const one = bySlug.get(slug)
                  return (
                    one && (
                      <a key={slug} href={one.href}>
                        <Egg src={one.egg} />
                        {one.name}
                      </a>
                    )
                  )
                })}
              </div>
            </li>
          ))}
        </ul>
        <div className="dshare__end">
          <p className="dshare__count" role="status">
            {count > 0 ? s.sharedCount(count) : picked.size > 1 ? s.sharedNone : s.sharedTooFew}
          </p>
          {planner && (
            <>
              <p>{s.planner}</p>
              <a className="dscene__go" href={planner}>
                {s.openPlanner}
                <ArrowIcon />
              </a>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
