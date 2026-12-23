import { StaticImg } from '@/components/site/StaticImg'
import { type NewsDay, type NewsItem, newsMonths } from '@/lib/news/news'

import './news.css'
import { newsStrings as s } from './strings'

const Tag = () => <span className="nv-tag">{s.premium}</span>

function Item({ item, first }: { item: NewsItem; first: boolean }) {
  const { image } = item
  return (
    <li className={image ? 'nv-item nv-item--shot' : 'nv-item'}>
      <StaticImg
        className="nv-ico"
        src={`/img/${item.icon}`}
        width={48}
        height={48}
        loading="lazy"
      />
      <div className="nv-txt">
        <h4>
          {item.title}
          {item.premium && (
            <>
              {' '}
              <Tag />
            </>
          )}
        </h4>
        <p>{item.text}</p>
        <a className="nv-go" href={item.href}>
          {item.link}
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
            <path d="M4.5 2.5 8 6 4.5 9.5" />
          </svg>
        </a>
      </div>
      {image && (
        // Las dos capturas van en el HTML, igual para todos (ISR), y el CSS esconde la del otro
        // modo: escondida y con carga diferida, el navegador no la descarga. La de la primera
        // novedad es lo más grande que se ve al entrar en un móvil (LCP): en oscuro, el modo de
        // entrada, se pide ya, sin esperar a los estilos.
        <div className="nv-shot">
          {(['dark', 'light'] as const).map((mode) => (
            <StaticImg
              key={mode}
              className={`nv-only-${mode}`}
              src={`/img/novedades/${image.name}-${mode}.webp`}
              width={image.width}
              height={image.height}
              alt={image.alt}
              {...(first && mode === 'dark'
                ? { fetchPriority: 'high' as const }
                : { loading: 'lazy' as const })}
            />
          ))}
        </div>
      )}
    </li>
  )
}

/**
 * /novedades (DESIGN.md, News page): lo que cambió en la web para quien la lee, por meses y
 * días. Es la misma para todos y no lleva JavaScript propio.
 */
export function NewsPage({ days }: { days: readonly NewsDay[] }) {
  const firstItem = days[0]?.items[0]
  return (
    <main className="nv" id="contenido" aria-labelledby="nv-title">
      <header className="nv-head">
        <h1 id="nv-title">{s.title}</h1>
        <p className="nv-lead">{s.lead}</p>
        <p className="nv-note">
          {s.note.before} <Tag /> {s.note.after} <a href={s.note.href}>{s.note.link}</a>
        </p>
      </header>
      {newsMonths(days).map((month) => (
        <section className="nv-month" key={month.id} aria-labelledby={month.id}>
          <h2 id={month.id}>{month.title}</h2>
          {month.days.map((day) => (
            <section
              className="nv-day"
              key={day.date}
              id={day.date}
              aria-labelledby={`t-${day.date}`}
            >
              <h3 className="nv-date" id={`t-${day.date}`}>
                <a href={`#${day.date}`}>
                  <time dateTime={day.date}>{day.label}</time>
                </a>
              </h3>
              <div className="nv-body">
                {day.items.length > 0 && (
                  <ul className="nv-list" role="list">
                    {day.items.map((item) => (
                      <Item key={item.title} item={item} first={item === firstItem} />
                    ))}
                  </ul>
                )}
                {day.items.length > 0 && day.small.length > 0 && (
                  <h4 className="nv-more">{s.small}</h4>
                )}
                {day.small.length > 0 && (
                  <ul className="nv-small">
                    {day.small.map((change) => (
                      <li key={change.text}>
                        {change.text}
                        {change.premium && (
                          <>
                            {' '}
                            <Tag />
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          ))}
        </section>
      ))}
    </main>
  )
}
