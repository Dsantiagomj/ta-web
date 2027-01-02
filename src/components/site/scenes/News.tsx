import type { CSSProperties } from 'react'

import { SceneImg } from '@/components/home/SceneImg'
import { NewsArt } from '@/components/news/NewsItems'
import { NEWS_ART, NEWS_PLACES } from '@/components/news/places'
import { latestNews, newsDays } from '@/lib/news/news'
import { NEWS_PATH } from '@/lib/news/path'

import { ArrowIcon, MegaphoneIcon } from '../icons'
import { siteShellStrings } from '../strings'
import { Strip } from './Strip'

const s = siteShellStrings.news

/** Lo último de /novedades, una tarjeta por novedad: lo mismo en la escena y en la franja. */
const Latest = () => (
  <ul className="sc-news" role="list">
    {latestNews(newsDays(), 4).map(({ label, ...item }, i) => (
      <li key={item.title} style={{ '--i': i } as CSSProperties}>
        <a href={item.href}>
          <NewsArt item={item} />
          <b>{item.title}</b>
          <small>{label}</small>
        </a>
      </li>
    ))}
  </ul>
)

const All = () => (
  <a className="scene-go" href={NEWS_PATH}>
    {s.all}
    <ArrowIcon />
  </a>
)

/** El altavoz de la barra, que abre su escena como una sección más (scenes-ui.ts). */
export const NewsButton = () => (
  <div className="site-news">
    <button
      type="button"
      className="np np--icon"
      aria-label={s.title}
      aria-expanded="false"
      aria-controls="menu-novedades"
      data-opens="novedades"
    >
      <MegaphoneIcon />
    </button>
    <div className="panel panel--novedades" id="menu-novedades" hidden>
      <div className="panel__txt">
        <p className="panel__t">{s.title}</p>
        <p className="panel__d">{s.about}</p>
        <All />
      </div>
      <div className="panel__body">
        <Latest />
      </div>
    </div>
  </div>
)

/** Su franja en el menú del móvil, detrás de las secciones. */
export const NewsStrip = ({ at }: { at: number }) => (
  <Strip
    at={at}
    id="sheet-novedades"
    label={s.title}
    place={NEWS_PLACES.guides}
    who={<SceneImg art={NEWS_ART.kwak} className="strip__who strip__who--kwak" />}
  >
    <Latest />
    <All />
  </Strip>
)
