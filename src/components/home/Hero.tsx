import { SiteOrWebLink } from '@/components/site/NewTab'
import { ArrowIcon, CloseIcon, SearchIcon } from '@/components/site/icons'
import { Picture } from '@/components/ui/Picture'
import { NOTICE_CLOSED_KEY } from '@/lib/browser-storage/keys'
import { indexTextDefaults, type IndexTexts } from '@/lib/site-copy/defaults'
import type { WellRead } from '@/lib/achievements/world'
import { type HomeNotice, noticeClosedStyle } from '@/lib/site-copy/notice'

import { TORRE_ASK } from './art'
import { type Card, Deal } from './deal/Deal'
import { HERO_SEARCH_ID } from './hero-search-strings'
import { HeroSearch } from './HeroSearch'
import { NoticeClose } from './NoticeClose'
import { wellReadArt } from './scene-art'
import { SceneImg } from './SceneImg'
import { homeStrings as s } from './strings'
import type { WellReadSlug } from './well-read'

/**
 * El hero de la portada (DESIGN.md, Home): el nombre con lo que es, una frase, y Torre que
 * pregunta qué misión estás haciendo sobre la búsqueda de misiones, que es la carta de arriba de
 * un mazo (prototipo ta-prototipos/buscador-carta), y las muy leídas. Detrás, el hipermago con una
 * carta por cada cosa de la portada (Deal). Sin JavaScript, la búsqueda manda el texto a /buscar.
 * Los textos son de «Portada e índices». Si Torre tiene un aviso activo, va en un bocadillo suyo
 * sobre la pregunta (NoticeBubble). El cielo del escenario es de noche o de día, según el modo.
 */
export function Hero({
  texts = indexTextDefaults.home,
  notice = null,
  wellRead = [],
  cards = [],
}: {
  texts?: IndexTexts['home']
  notice?: HomeNotice | null
  wellRead?: readonly WellRead<WellReadSlug>[]
  cards?: readonly Card[]
}) {
  return (
    <section className="hero" aria-labelledby="h-hero">
      {/* El texto va antes que el escenario, que es como se ve en el móvil: Chrome puede pintar con
          el HTML a medias y lo pintado no se mueve al llegar el resto. */}
      <div className="home-wrap hero__in">
        <div className="hero__txt">
          <h1 id="h-hero" className="hero__t">
            <span className="hero__eyebrow">{texts.eyebrow}</span>{' '}
            {/* Fuera de la revisión de la maquetación: en el móvil el nombre va a propósito una
                palabra por línea (base.css, .hero__name), y no cambia de alto al llegar la fuente. */}
            <span className="hero__name" data-layout-lint-ignore="">
              {texts.title}
            </span>
          </h1>
          <p className="hero__lead">{texts.lead}</p>
          {notice && <NoticeBubble notice={notice} />}
          <form className="ask" role="search" aria-label={s.searchForm} action="/buscar">
            <div className="ask__top">
              <span className="ask__torre">
                <Picture
                  image={TORRE_ASK}
                  alt=""
                  sizes="(max-width: 30rem) 104px, (min-width: 90rem) 172px, calc(7vw + 72px)"
                />
              </span>
              <p className="ask__line">
                <span className="ask__who">{s.who}</span>
                <label className="ask__q" htmlFor={HERO_SEARCH_ID}>
                  {texts.question}
                </label>
              </p>
            </div>
            <div className="ask__deck">
              <span className="ask__pile" aria-hidden="true">
                <i />
                <i />
              </span>
              <HeroSearch
                icon={<SearchIcon className="ask__icon" />}
                arrow={<ArrowIcon className="ask__arrow" />}
              />
            </div>
            <p className="sr-only" id={`${HERO_SEARCH_ID}-ayuda`}>
              {s.searchHelp}
            </p>
          </form>
          {wellRead.length > 0 && <WellReadCards guides={wellRead} />}
        </div>
      </div>
      <Deal cards={cards} />
    </section>
  )
}

/** Las muy leídas, en el hueco bajo la búsqueda: solo en ventanas donde caben (base.css, .ask-rec). */
function WellReadCards({ guides }: { guides: readonly WellRead<WellReadSlug>[] }) {
  return (
    <nav className="ask-rec" aria-labelledby="h-muy-leidas">
      <p className="ask-rec__t" id="h-muy-leidas">
        {s.wellRead}
      </p>
      <ul className="ask-rec__list" role="list">
        {guides.map(({ slug, title, zone }) => (
          <li key={slug}>
            <a href={`/${slug}`}>
              <span className="ask-rec__face">
                <span className="ask-rec__art">
                  <SceneImg art={wellReadArt(slug)} />
                </span>
                <span className="ask-rec__txt">
                  <b>{title}</b> {zone && <small>{zone}</small>}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/**
 * El aviso de Torre (prototipo B, «Torre lo dice»): un bocadillo con la cola hacia su cabeza,
 * fuera del formulario de búsqueda. Quien lo cerró no lo ve: el script del <head> marca
 * data-notice-closed y la regla que va con el aviso lo esconde antes de pintarlo.
 */
function NoticeBubble({ notice }: { notice: HomeNotice }) {
  return (
    <aside className="ask-news" aria-label={s.notice.label}>
      <style>{noticeClosedStyle(notice.id)}</style>
      <p className="ask-news__txt">
        <span className="ask-news__t">{notice.text}</span>
        {notice.link && (
          <SiteOrWebLink className="ask-news__go" href={notice.link.url}>
            {notice.link.label}
            <ArrowIcon className="ask-news__arrow" />
          </SiteOrWebLink>
        )}
      </p>
      <NoticeClose
        id={notice.id}
        storageKey={NOTICE_CLOSED_KEY}
        endsAt={notice.endsAt}
        label={s.notice.close}
      >
        <CloseIcon className="notice__xi" />
      </NoticeClose>
    </aside>
  )
}
