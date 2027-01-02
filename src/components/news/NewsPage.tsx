import type { CSSProperties } from 'react'

import { SceneImg } from '@/components/home/SceneImg'
import { StaticImg } from '@/components/site/StaticImg'
import { ButtonLink } from '@/components/ui/Button'
import { dayLabel, type NewsDay, type NewsItem, newsMonths, yearOf } from '@/lib/news/news'

import './news.css'
import { NewsArt, NewsList, NewsSmallList, PremiumTag } from './NewsItems'
import { NEWS_ART, NEWS_PLACES } from './places'
import { newsMarksScript } from './seen-script'
import { newsStrings as s } from './strings'

/** Las cartas que caben junto a la grande, y los arreglos que caben bajo su botón. */
const CARDS = 2
const SMALL = 3

/** Un hueco que llena el script de abajo si ese día es nuevo para quien mira. */
const empty = { dangerouslySetInnerHTML: { __html: '' }, suppressHydrationWarning: true }

/** Otra novedad del mismo día: una carta del mazo de la portada. */
function Card({ item, at }: { item: NewsItem; at: number }) {
  return (
    <li style={{ '--i': at } as CSSProperties}>
      <a className="nv-card" href={item.href}>
        <NewsArt item={item} />
        <h3>
          {item.title}
          {item.premium && <PremiumTag />}
        </h3>
        <p>{item.text}</p>
      </a>
    </li>
  )
}

/** El kwak de viento, que trae el correo. */
const Kwak = () => (
  <div className="nv-kwak" aria-hidden="true">
    <span className="nv-kwak__body">
      <SceneImg art={NEWS_ART.kwak} />
      <SceneImg art={NEWS_ART.letter} className="nv-kwak__letter" />
    </span>
    <p>{s.kwak}</p>
  </div>
)

/** El último día, en grande sobre el sitio del juego de lo primero que trae. */
function Now({ day }: { day: NewsDay }) {
  const { date, small } = day
  const [main, ...others] = day.items
  const place = NEWS_PLACES[main?.place ?? 'guides']
  const cards = others.slice(0, CARDS)
  const rest = others.slice(CARDS)
  // Con muchos arreglos, van abajo enteros: partidos en dos sitios no se entenderían.
  const below = small.length > SMALL && main ? small : []
  return (
    <>
      <section className="nv-now" id={date} aria-labelledby="nv-main">
        {/* Lo más grande de la primera pantalla (LCP): se pide ya. */}
        <StaticImg
          className="nv-now__place"
          src={place.src}
          srcSet={place.srcSet}
          sizes="100vw"
          width={place.width}
          height={place.height}
          alt=""
          fetchPriority="high"
        />
        <div className="nv-now__in">
          <div className="nv-now__txt">
            <p className="nv-now__date">
              <time dateTime={date}>{dayLabel(date)}</time>
              <span className="nv-new" data-day={date} {...empty} />
            </p>
            <h2 id="nv-main">{main?.title ?? s.fixes}</h2>
            {main && (
              <>
                <p>
                  {main.text}
                  {main.premium && <PremiumTag />}
                </p>
                <ButtonLink className="nv-now__go" href={main.href}>
                  {main.link}
                </ButtonLink>
              </>
            )}
            {small.length > 0 && below.length === 0 && (
              <NewsSmallList changes={small} className="nv-now__small" />
            )}
          </div>
          {cards.length > 0 && (
            <ul className="nv-cards" role="list">
              {cards.map((item, i) => (
                <Card key={item.title} item={item} at={i} />
              ))}
            </ul>
          )}
          <Kwak />
        </div>
      </section>
      {(rest.length > 0 || below.length > 0) && (
        <section className="nv-more" aria-labelledby="nv-more">
          <h2 className="nv-month" id="nv-more">
            {s.sameDay(dayLabel(date))}
          </h2>
          {rest.length > 0 && <NewsList items={rest} as="h3" />}
          {below.length > 0 && <NewsSmallList changes={below} />}
        </section>
      )}
    </>
  )
}

/** Un día del camino. */
function Day({ day: { date, items, small, label } }: { day: NewsDay & { label: string } }) {
  const [number, ...rest] = label.split(' ')
  return (
    <>
      <p className="nv-seen" data-day={date} {...empty} />
      <section className="nv-day" id={date} aria-labelledby={`t-${date}`}>
        <h3 className="nv-date" id={`t-${date}`}>
          <a href={`#${date}`}>
            <time dateTime={date}>
              <b>{number}</b> <span>{rest.join(' ')}</span>
            </time>
          </a>
          <span className="nv-new" data-day={date} {...empty} />
        </h3>
        <div className="nv-day__in">
          {items.length > 0 && <NewsList items={items} as="h4" />}
          {items.length > 0 && small.length > 0 && <h4 className="nv-also">{s.small}</h4>}
          {small.length > 0 && <NewsSmallList changes={small} />}
        </div>
      </section>
    </>
  )
}

/**
 * /novedades (docs/agents/design/shell.md, News page): lo que cambió en la web para quien la lee.
 * El último día en grande y, detrás, el camino de los anteriores. Es la misma para todos: lo
 * nuevo desde la última visita lo señala un script en línea (seen-script.ts).
 */
export function NewsPage({ days }: { days: readonly NewsDay[] }) {
  const [now, ...before] = days
  const months = newsMonths(before)
  return (
    <main className="nv" id="contenido" aria-labelledby="nv-title">
      <header className="nv-head">
        <h1 id="nv-title">{s.title}</h1>
        <div>
          <p>{s.lead}</p>
          <p className="nv-note">
            {s.note.before}
            <PremiumTag /> {s.note.after} <a href={s.note.href}>{s.note.link}</a>
          </p>
        </div>
      </header>
      {now && <Now day={now} />}
      {now && months.length > 0 && (
        <div className="nv-path">
          {months.map(({ id, name, year, days: list }, i) => {
            const month = year === yearOf(now.date) ? name : s.monthOfYear(name, year)
            return (
              <section key={id} aria-labelledby={id}>
                <h2 className="nv-month" id={id}>
                  {i ? s.month(month) : s.before(month)}
                </h2>
                {list.map((day) => (
                  <Day key={day.date} day={day} />
                ))}
              </section>
            )
          })}
        </div>
      )}
      <script dangerouslySetInnerHTML={{ __html: newsMarksScript }} />
    </main>
  )
}
