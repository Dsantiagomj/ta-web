import type { CSSProperties } from 'react'

import { ArrowIcon } from '@/components/site/icons'
import { cx } from '@/components/ui/cx'
import { Picture } from '@/components/ui/Picture'
import type { ChecklistRoutes } from '@/lib/checklists/routes'
import { checklistIndexStrings } from '@/lib/checklists/strings'

import type { CastMember } from '../windows/cast'
import { Who } from '../windows/Who'
import { finderDofus, firstPick } from './find'
import { finderText } from './finder-text'

const s = checklistIndexStrings.finder

type Vars = CSSProperties & Record<`--${string}`, string | number>

/**
 * «¿Vas por un Dofus en concreto?» (docs/agents/design/checklists.md): se elige un huevo y salen los
 * personajes de las checklists que lo dan, cada uno con el paso en que cae. El servidor deja elegido
 * el que dan más; finder-ui.ts cambia de uno a otro.
 */
export function Finder({ cast, routes }: { cast: readonly CastMember[]; routes: ChecklistRoutes }) {
  const all = finderDofus(cast, routes)
  const picked = firstPick(all)
  // Con una sola checklist o un solo Dofus no hay nada que buscar.
  if (!picked || all.length < 2 || picked.in.length < 2) return null
  const giving = cast.filter(({ entry }) =>
    all.some((d) => d.in.some((f) => f.slug === entry.slug)),
  )
  return (
    <section className="fd" aria-labelledby="fd-t" data-finder="">
      <div className="fd__top">
        <h2 id="fd-t" className="ck-h2">
          {s.title}
        </h2>
        <p className="ck-sub">{s.lead}</p>
        <div className="fd__eggs" role="group" aria-label={s.group}>
          {all.map((dofus) => (
            <button
              key={dofus.name}
              type="button"
              className="fd__egg"
              aria-pressed={dofus === picked}
              title={dofus.name}
              data-name={dofus.name}
              data-guide={dofus.href}
              data-in={JSON.stringify(dofus.in.map(({ slug, n }) => (n ? [slug, n] : [slug])))}
            >
              <Picture image={dofus.egg} alt={dofus.name} sizes="3.375rem" />
            </button>
          ))}
        </div>
        <div className="fd__what">
          <p role="status" data-picked="">
            {picked.name}
          </p>
          <a href={picked.href ?? '#'} hidden={!picked.href} data-guide-link="">
            {s.guide}
            <ArrowIcon />
          </a>
        </div>
      </div>
      <div className="fd__stage">
        <div className="fd__bg" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element -- archivo estático ya en AVIF */}
          <img
            alt=""
            src="/img/inicio/templo-1710.avif"
            srcSet="/img/inicio/templo-900.avif 900w, /img/inicio/templo-1710.avif 1710w"
            sizes="100vw"
            width={1710}
            height={866}
            loading="lazy"
            decoding="async"
          />
        </div>
        <ul
          className="fd__cast"
          role="list"
          style={{ '--n': picked.in.length } as Vars}
          data-cast=""
        >
          {giving.map((member) => {
            const { slug, href } = member.entry
            const at = picked.in.findIndex((found) => found.slug === slug)
            const found = picked.in[at]
            return (
              <li
                key={slug}
                className={cx('fd__one', found && 'is-in')}
                style={{ '--k': Math.max(at, 0) } as Vars}
                data-slug={slug}
                inert={!found}
              >
                <a href={found?.n ? `${href}#paso-${found.n}` : href} data-href={href}>
                  <span className="fd__who" aria-hidden="true">
                    <Who member={member} rem={22} />
                  </span>
                  <span className="fd__sign">
                    <b>{finderText.at(found?.n)}</b>
                    <span>{member.name}</span>
                  </span>
                </a>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
