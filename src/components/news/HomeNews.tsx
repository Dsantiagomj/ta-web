import { GoLink } from '@/components/home/GoLink'
import { latestNews, newsDays } from '@/lib/news/news'
import { NEWS_PATH } from '@/lib/news/path'

import { NewsList } from './NewsItems'
import { newsStrings } from './strings'

const s = newsStrings.home

/** «Lo último en la web» en la portada: tres novedades y el camino a todas. */
export function HomeNews() {
  const items = latestNews(newsDays(), 3)
  if (items.length === 0) return null
  return (
    <section className="home-sec home-news" aria-labelledby="h-news">
      <div className="home-wrap">
        <div className="home-news__head">
          <h2 id="h-news" className="home-h2 rv">
            {s.title}
          </h2>
          <GoLink href={NEWS_PATH}>{s.all}</GoLink>
        </div>
        <NewsList items={items} as="h3" />
      </div>
    </section>
  )
}
