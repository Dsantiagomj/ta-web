import type { CSSProperties, ReactNode } from 'react'

import { landscape } from '@/components/home/scene-art'
import { ArrowIcon } from '@/components/site/icons'
import { cx } from '@/components/ui/cx'
import { Picture } from '@/components/ui/Picture'
import type { ImageAsset } from '@/components/ui/types'
import type { ChecklistEntry, ChecklistTeaser } from '@/lib/checklists/list'
import type { ChecklistRoute, ChecklistRoutes } from '@/lib/checklists/routes'
import { checklistIndexStrings as s } from '@/lib/checklists/strings'

import { castOf, figureArt, type CastMember } from './cast'

// El paisaje cubre la ventana abierta (checklists-index.css): unos 960px en el móvil y en la tableta, y algo
// más de media pantalla desde 1200px, nunca menos de 62rem.
const PLACE_SIZES = '(min-width: 1712px) 58vw, (min-width: 75rem) 62rem, 60rem'

type Vars = CSSProperties & Record<`--${string}`, string | number>

const Place = ({ member, priority }: { member: CastMember; priority: boolean }) => {
  if (!member.place) {
    const { scene } = member.entry
    return scene && <Picture image={scene} alt="" sizes={PLACE_SIZES} priority={priority} />
  }
  const { src, srcSet, width, height } = landscape(member.place)
  return (
    // eslint-disable-next-line @next/next/no-img-element -- archivo estático ya en AVIF
    <img
      alt=""
      src={src}
      srcSet={srcSet}
      sizes={PLACE_SIZES}
      width={width}
      height={height}
      decoding="async"
      {...(priority ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })}
    />
  )
}

const Who = ({ member, priority }: { member: CastMember; priority: boolean }) => {
  if (!member.who) {
    const { npc } = member.entry
    return npc ? <Picture image={npc} alt="" sizes="24rem" priority={priority} /> : null
  }
  const { src, srcSet, width, height } = figureArt(member.who)
  // Lo que mide a lo alto (36rem, de media; en columna, 21), en ancho: la figura no se deforma.
  const wide = (rem: number) => `${Math.round((width / height) * rem)}rem`
  const sizes = `(min-width: 75rem) ${wide(36)}, ${wide(21)}`
  return (
    // eslint-disable-next-line @next/next/no-img-element -- archivo estático ya en AVIF
    <img
      alt=""
      src={src}
      srcSet={srcSet}
      sizes={sizes}
      width={width}
      height={height}
      decoding="async"
      {...(priority ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })}
    />
  )
}

/** Un huevo a su tamaño: su archivo mide 128px. */
const Egg = ({ image }: { image: ImageAsset }) => (
  <Picture image={image} alt="" sizes="4rem" className="vt__egg" />
)

/** Desde cuántos Dofus se enseña el camino entero; con menos, basta el suyo junto al nombre. */
const ROAD_MIN = 3

const Road = ({ route }: { route: ChecklistRoute }) => {
  const eggs = route.dofus.flatMap(({ name, egg }) => (egg ? [{ name, egg }] : []))
  if (eggs.length < ROAD_MIN) return null
  return (
    <span className="vt__road">
      <span className="sr-only">{s.road(eggs.map(({ name }) => name))}</span>
      <span aria-hidden="true">
        {eggs.map(({ name, egg }) => (
          <i key={name} title={name}>
            <Picture image={egg} alt="" sizes="2.125rem" />
          </i>
        ))}
      </span>
    </span>
  )
}

/** Lo que falta por empezar y, cuando el navegador lo sabe (progress-ui.ts), por dónde vas. */
const Going = ({ route, slug }: { route?: ChecklistRoute; slug: string }) => (
  <>
    <span className="vt__new">
      {route && <span className="vt__size">{s.size(route.kind, route.size, slug)}</span>}
      <span className="vt__go">
        {s.start}
        <ArrowIcon />
      </span>
    </span>
    {route && (
      // Vacío hasta que se sabe: aparece en el sitio del otro, sobre el arte, sin mover la página.
      <span className="vt__going" data-poster-progress={slug} hidden>
        <span className="vt__at" data-at="" />
        <span className="vt__bar">
          <span>
            <i />
          </span>
          <b data-poster-pct="" />
        </span>
        <span className="vt__go">
          <span data-go="" />
          <ArrowIcon />
        </span>
      </span>
    )}
  </>
)

function Window({
  member,
  route,
  index,
}: {
  member: CastMember
  route?: ChecklistRoute
  index: number
}) {
  const { entry, name, text, framing } = member
  const egg =
    route && route.dofus.filter((dofus) => dofus.egg).length >= ROAD_MIN ? undefined : entry.egg
  const figure = member.who ? true : Boolean(entry.npc)
  const style: Vars = {
    '--i': index,
    '--eyes': framing.eyes,
    '--face': `${framing.face * 100}%`,
    '--tall': framing.tall,
    ...(framing.open && { '--open': framing.open }),
  }
  // La abierta al cargar: su paisaje y su personaje son lo más grande de la pantalla.
  const priority = index === 0
  const inner = (body: ReactNode, badge?: string) => (
    <>
      <span className="vt__art" aria-hidden="true">
        <Place member={member} priority={priority} />
      </span>
      {figure ? (
        <span className="vt__who" aria-hidden="true">
          <Who member={member} priority={priority} />
        </span>
      ) : (
        entry.egg && (
          <span className="vt__alone" aria-hidden="true">
            <Egg image={entry.egg} />
          </span>
        )
      )}
      <span className="vt__shade" aria-hidden="true" />
      {body}
      <span className="vt__name" aria-hidden={entry.href ? true : undefined}>
        {badge && <small>{badge}</small>}
        <b>{name}</b>
        {route && <small data-short-pct={entry.slug} hidden />}
      </span>
    </>
  )
  if (!entry.href) {
    return (
      <li className="vt__p vt__p--off" style={style}>
        <div className="vt__in" aria-disabled="true">
          {inner(null, s.preparing)}
        </div>
      </li>
    )
  }
  return (
    <li
      className={cx('vt__p', index === 0 && 'is-on')}
      style={style}
      data-window={entry.slug}
      data-checklist={route?.kind === 'souls' ? 'souls' : route?.id}
    >
      <a className="vt__in" href={entry.href}>
        <span className="sr-only vt__sr">{name}</span>
        {inner(
          <span className="vt__txt">
            <span className="vt__h">
              {egg && <Egg image={egg} />}
              <span className="vt__t">{name}</span>
            </span>
            {text && <span className="vt__d">{text}</span>}
            <Going route={route} slug={entry.slug} />
            {route && <Road route={route} />}
          </span>,
        )}
      </a>
    </li>
  )
}

/** La ventana «???»: a oscuras, el huevo en silueta, sin enlace. No se abre. */
const Soon = ({ teaser, index }: { teaser: ChecklistTeaser; index: number }) => (
  <li className="vt__p vt__p--soon" style={{ '--i': index } as Vars}>
    <div className="vt__in">
      <span className="vt__art" aria-hidden="true">
        {teaser.scene && <Picture image={teaser.scene} alt="" sizes={PLACE_SIZES} />}
      </span>
      <span className="vt__shade" aria-hidden="true" />
      {teaser.egg && (
        <span className="vt__alone" aria-hidden="true">
          <Egg image={teaser.egg} />
        </span>
      )}
      <span className="vt__name">
        {teaser.label && <small>{teaser.label}</small>}
        <b>{teaser.text}</b>
      </span>
    </div>
  </li>
)

/**
 * Las checklists como ventanales inclinados a su sitio del juego (docs/agents/design/checklists.md):
 * una abierta, con su personaje entero y por dónde vas, y las demás asomando. El servidor abre la
 * primera; windows-ui.ts abre las otras y, con progreso guardado, la última que marcaste.
 */
export function Windows({
  entries,
  routes = {},
  teaser = null,
}: {
  entries: ChecklistEntry[]
  routes?: ChecklistRoutes
  teaser?: ChecklistTeaser | null
}) {
  const cast = castOf(entries)
  const count = cast.length + (teaser ? 1 : 0)
  return (
    <ul
      className="vt"
      role="list"
      aria-label={s.list}
      style={{ '--n': count } as Vars}
      data-windows=""
    >
      {cast.map((member, index) => (
        <Window
          key={member.entry.slug}
          member={member}
          route={routes[member.entry.slug]}
          index={index}
        />
      ))}
      {teaser && <Soon teaser={teaser} index={cast.length} />}
    </ul>
  )
}
