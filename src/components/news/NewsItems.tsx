import type { CSSProperties } from 'react'

import { SceneImg } from '@/components/home/SceneImg'
import { ArrowIcon } from '@/components/site/icons'
import { StaticImg } from '@/components/site/StaticImg'
import { cx } from '@/components/ui/cx'
import type { NewsItem, NewsSmall } from '@/lib/news/news'

import { smallPlace } from './places'
import { newsStrings as s } from './strings'

const at = (i: number) => ({ '--i': i }) as CSSProperties

/** «Premium», con su espacio delante: va al final de lo que etiqueta. */
export const PremiumTag = () => (
  <>
    {' '}
    <span className="nv-tag">{s.premium}</span>
  </>
)

/** La ventana de una novedad: su sitio del juego con su dibujo o, si la tiene, su captura. */
export function NewsArt({ item, shot = false }: { item: NewsItem; shot?: boolean }) {
  const { icon, image, place } = item
  return (
    <span className={cx('nv-art', shot && image && 'nv-art--shot')}>
      {shot && image ? (
        // Las dos capturas van en el HTML, igual para todos (ISR), y el CSS esconde la del otro
        // modo: escondida y con carga diferida, el navegador no la descarga.
        (['dark', 'light'] as const).map((mode) => (
          <StaticImg
            key={mode}
            className={`nv-art__shot nv-only-${mode}`}
            src={`/img/novedades/${image.name}-${mode}.webp`}
            width={image.width}
            height={image.height}
            alt={image.alt}
            loading="lazy"
          />
        ))
      ) : (
        <>
          <SceneImg art={smallPlace(place)} className="nv-art__place" />
          <StaticImg
            className="nv-art__thing"
            src={`/img/${icon}`}
            width={64}
            height={64}
            alt=""
            loading="lazy"
          />
        </>
      )}
    </span>
  )
}

/** Novedades en rejilla: cada una es un enlace entero a donde se usa. */
export function NewsList({ items, as: Title }: { items: readonly NewsItem[]; as: 'h3' | 'h4' }) {
  return (
    <ul className="nv-list" role="list">
      {items.map((item, i) => (
        <li key={item.title} style={at(i)}>
          <a className="nv-item" href={item.href}>
            <NewsArt item={item} shot />
            <div className="nv-item__txt">
              <Title>
                {item.title}
                {item.premium && <PremiumTag />}
              </Title>
              <span className="nv-item__d">{item.text}</span>
              <span className="nv-go">
                {item.link}
                <ArrowIcon />
              </span>
            </div>
          </a>
        </li>
      ))}
    </ul>
  )
}

/** Los cambios pequeños de un día, en una frase cada uno. */
export const NewsSmallList = ({
  changes,
  className = 'nv-small',
}: {
  changes: readonly NewsSmall[]
  className?: string
}) => (
  <ul className={className}>
    {changes.map(({ text, premium }) => (
      <li key={text}>
        {text}
        {premium && <PremiumTag />}
      </li>
    ))}
  </ul>
)
