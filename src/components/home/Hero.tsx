import { SiteOrWebLink } from '@/components/site/NewTab'
import { ArrowIcon, CloseIcon, SearchIcon } from '@/components/site/icons'
import { StaticImg } from '@/components/site/StaticImg'
import { Picture } from '@/components/ui/Picture'
import { NOTICE_CLOSED_KEY } from '@/lib/browser-storage/keys'
import { indexTextDefaults, type IndexTexts } from '@/lib/site-copy/defaults'
import { type HomeNotice, noticeClosedStyle } from '@/lib/site-copy/notice'

import { KROSMOZ, ORBS, TORRE_ASK } from './art'
import { HERO_SEARCH_ID } from './hero-search-strings'
import { HeroSearch } from './HeroSearch'
import { NoticeClose } from './NoticeClose'
import { homeStrings as s } from './strings'

/**
 * El hero de la portada (DESIGN.md, Home): el nombre con lo que es, una frase, y Torre que
 * pregunta qué misión estás haciendo sobre la búsqueda de misiones. A un lado, la isla del
 * Krosmoz con los seis Dofus primordiales, que es la imagen principal en el móvil. Sin
 * JavaScript, la búsqueda manda el texto a /buscar. Los textos son de «Portada e índices».
 * Si Torre tiene un aviso activo, va en un bocadillo suyo sobre la pregunta (NoticeBubble).
 */
export function Hero({
  texts = indexTextDefaults.home,
  notice = null,
}: {
  texts?: IndexTexts['home']
  notice?: HomeNotice | null
}) {
  return (
    <section className="hero" aria-labelledby="h-hero">
      <div className="home-wrap hero__in">
        {/* La isla va antes que el texto en el HTML, que es como se ve en el móvil. Chrome puede
            pintar con el HTML a medias: con el texto delante y la isla subida con `order`, ese
            primer pintado lo dejaba arriba y bajaba 240 px al llegar la isla. */}
        <div className="hero__art" aria-hidden="true">
          {/* La imagen principal en el móvil. Se pinta al 112 % con los bordes difuminados por
              la máscara, así que basta un 85 % del ancho: a 412 px y 1,75x pide la de 640. */}
          <Picture
            image={KROSMOZ}
            alt=""
            priority
            sizes="(min-width: 64rem) 760px, 85vw"
            className="hero__isle"
          />
          {ORBS.map((orb) => (
            <span
              key={orb.slug}
              className="orb"
              style={{ '--x': orb.x, '--y': orb.y, '--bob': orb.delay } as React.CSSProperties}
            >
              {/* Baja prioridad: no compiten con la isla, la imagen principal. */}
              <StaticImg src={orb.src} width={128} height={128} fetchPriority="low" />
            </span>
          ))}
        </div>
        <div className="hero__txt">
          <h1 id="h-hero" className="hero__t">
            <span className="hero__eyebrow">{texts.eyebrow}</span>{' '}
            {/* Fuera de la revisión de la maquetación: el nombre va a propósito una palabra por
                línea (base.css, .hero__name), así no cambia de alto al llegar la fuente (CLS). */}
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
            <HeroSearch
              icon={<SearchIcon className="ask__icon" />}
              arrow={<ArrowIcon className="ask__arrow" />}
            />
            <p className="sr-only" id={`${HERO_SEARCH_ID}-ayuda`}>
              {s.searchHelp}
            </p>
          </form>
        </div>
      </div>
    </section>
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
