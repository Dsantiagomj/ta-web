import type { CSSProperties } from 'react'

import { LINEUP } from '@/components/home/lineup/cast'
import { npc, zoneThumb } from '@/components/home/scene-art'
import { SceneImg } from '@/components/home/SceneImg'
import { homeStrings } from '@/components/home/strings'
import { WORLD_ZONES } from '@/components/home/world/zones'
import { Card } from '@/components/ui/Card'
import { PLANNER_HREF } from '@/lib/planner/client/strings'

import { toolCards } from '../hand/cards'
import { CardWindow } from '../hand/CardWindow'
import { ArrowIcon } from '../icons'
import type { MenuData, PanelSection } from '../menu-sections'
import { DOFUS_FEATURED, social } from '../nav'
import { NEW_TAB, NewTabNote } from '../NewTab'
import { StaticImg } from '../StaticImg'
import { siteShellStrings } from '../strings'
import { AlmanaxSlot } from './AlmanaxSlot'

// Lo que enseñan igual la escena de la barra (Scene.tsx) y la franja del móvil (Sheet.tsx).

const s = siteShellStrings.scenes

/** El orden en que entra cada pieza al abrir la escena. */
const turn = (i: number) => ({ '--i': i }) as CSSProperties

const ZONE_NAMES: Record<string, string> = { ...homeStrings.world.short, ...s.zones }

/** Las zonas del mapa de la portada, cada una a sus logros. */
const Zones = () => (
  <ul className="sc-zones" role="list">
    {WORLD_ZONES.map(({ anchor }, i) => (
      <li key={anchor} style={turn(i % 6)}>
        <a href={`/metalogros#${anchor}`}>
          <SceneImg art={zoneThumb(anchor)} />
          <b>{ZONE_NAMES[anchor]}</b>
        </a>
      </li>
    ))}
  </ul>
)

/**
 * Todos los Dofus de la colección de guías, en el orden de Torre: los que aún no tienen guía
 * publicada salen apagados y sin enlace.
 */
const Eggs = ({ dofus }: Pick<MenuData, 'dofus'>) => (
  <ul className="sc-eggs" role="list">
    {dofus.map(({ name, href, image }) => (
      <li key={name}>
        <Card
          variant="bare"
          as="span"
          href={href}
          off={!href}
          className={href ? undefined : 'egg-soon'}
        >
          {image ? (
            <StaticImg src={image.src} width={64} height={64} alt="" loading="lazy" />
          ) : (
            <span className="egg-none" aria-hidden="true" />
          )}
          <span>{name}</span>
          {!href && <span className="sr-only">{siteShellStrings.preparing}</span>}
        </Card>
      </li>
    ))}
  </ul>
)

/**
 * El reparto de checklists de la portada (lineup/cast.ts). Una En preparación enlaza a Squarespace
 * y lo dice al lector de pantalla; las que no están en el reparto salen en «Ver todas».
 */
function Cast({ checklists }: Pick<MenuData, 'checklists'>) {
  const cast = LINEUP.flatMap((one, place) => {
    const found = checklists.find(({ slug, href }) => slug === one.slug && href)
    return found ? [{ ...found, ...one, place }] : []
  })
  if (cast.length === 0) return null
  return (
    <ul className="sc-cast" role="list">
      {cast.map(({ slug, href, legacy, place, who }, i) => (
        <li key={slug} style={turn(i)}>
          <a href={href} data-place={place}>
            <span className="sc-cast__who">
              <SceneImg art={npc(who)} data-who={who} />
            </span>
            <b>
              {homeStrings.lineup.cast[slug].name}
              {legacy && <span className="sr-only">{siteShellStrings.legacyChecklist}</span>}
            </b>
          </a>
        </li>
      ))}
    </ul>
  )
}

/** Las herramientas abiertas en este entorno, con lo que pide cada una. */
function Tools({ sections, places = [], planner = false, featured = DOFUS_FEATURED }: MenuData) {
  const cards = toolCards({ sections, places, planner })
  if (cards.length === 0) return null
  return (
    <ul className="sc-tools" role="list">
      {cards.map(({ href, name, text, art, thing, window, tag }, i) => (
        <li key={href} style={turn(i)}>
          <a href={href}>
            <span className="sc-tools__art" aria-hidden="true">
              <SceneImg art={art} className="sc-tools__place" />
              {href === PLANNER_HREF ? (
                <span className="sc-tools__eggs">
                  {featured.map(({ src }) => (
                    <StaticImg key={src} src={src} width={64} height={64} alt="" loading="lazy" />
                  ))}
                </span>
              ) : (
                thing && (
                  <StaticImg
                    className="sc-tools__thing"
                    src={thing.src}
                    width={thing.size}
                    height={thing.size}
                    alt=""
                    loading="lazy"
                  />
                )
              )}
              {window && <CardWindow of={window} />}
            </span>
            <b>{name}</b> <span>{text}</span>{' '}
            <small data-tag={tag}>{homeStrings.tools.tag[tag]}</small>
          </a>
        </li>
      ))}
    </ul>
  )
}

export function SceneBody({ sec, ...data }: MenuData & { sec: PanelSection }) {
  switch (sec.key) {
    case 'misiones':
      return <Zones />
    case 'dofus':
      return <Eggs dofus={data.dofus} />
    case 'checklists':
      return <Cast checklists={data.checklists} />
    case 'comunidad':
      return <Tools {...data} />
    case 'almanax':
      return <AlmanaxSlot />
  }
}

/** El enlace a la página de la sección; Herramientas no tiene y lleva al Discord de Torre. */
export function SceneGo({ sec, socials }: { sec: PanelSection } & Pick<MenuData, 'socials'>) {
  const [href, tab] = sec.href ? [sec.href] : [social('discord', socials).href, NEW_TAB]
  return (
    <a className="scene-go" href={href} {...tab}>
      {s.go[sec.key]}
      {tab && <NewTabNote />}
      <ArrowIcon />
    </a>
  )
}
