import { GAME_ICONS } from '@/components/game/game-icons'
import { CloseIcon } from '@/components/game/icons'
import { GuideRichText } from '@/components/game/GuideRichText'
import { Picture } from '@/components/ui/Picture'
import type { DofusGuideView } from '@/lib/dofus-guides/page'
import type { DofusPlace } from '@/lib/dofus-guides/places'
import { dofusPageStrings as s } from '@/lib/dofus-guides/strings'
import { formatAmount } from '@/lib/guides/display'

import { EggArt } from './DofusArrival'
import { hasQuests } from './DofusQuests'
import { PlaceImage } from './PlaceImage'

/** Lo que da el Dofus: los objetos que nombra Torre, con su icono, y el resto de su texto. */
function Rewards({ rewards, rewardItems }: Pick<DofusGuideView, 'rewards' | 'rewardItems'>) {
  if (!rewards && rewardItems.length === 0) return null
  return (
    <div className="dend__rew">
      {rewardItems.length > 0 && (
        <ul role="list">
          {rewardItems.map(({ item, quantity, detail, href }) => (
            <li key={item.name} className="dneeds__row">
              <span className="dneeds__i" aria-hidden="true">
                {item.icon && <Picture image={item.icon} alt="" />}
              </span>
              <span className="dneeds__t">
                {quantity != null && (
                  <>
                    <b>{formatAmount(quantity)} ×</b>{' '}
                  </>
                )}
                {href ? <a href={href}>{item.name}</a> : item.name}
                {detail && <span className="dneeds__more"> ({detail})</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {rewards && <GuideRichText content={rewards} />}
    </div>
  )
}

/** «¿Cuál sigue?»: los huevos de todos los Dofus; debajo, cuál es el señalado (path-island.ts). */
function WhichNext({ eggs }: Pick<DofusGuideView, 'eggs'>) {
  const next = eggs.find((egg) => egg.next)
  if (!next) return null
  return (
    <div className="dend__next">
      <h3 id="dg-sigue">{s.which}</h3>
      <ol role="list" className="deggs" aria-labelledby="dg-sigue">
        {eggs.map(({ name, href, egg, current, next: following, meta }) => (
          <li key={href}>
            <a
              href={href}
              title={name}
              aria-label={name}
              aria-current={current ? 'page' : undefined}
              data-next={following ? '' : undefined}
              data-meta={current ? s.reading : meta}
            >
              {egg && <Picture image={egg} alt="" />}
            </a>
          </li>
        ))}
      </ol>
      <p className="dend__which" aria-hidden="true">
        <b>{next.name}</b> <span>{next.meta}</span>
      </p>
    </div>
  )
}

/** El final del camino: tu Dofus, lo que da y cuál sigue. */
export function DofusEnd({ view, place }: { view: DofusGuideView; place?: DofusPlace }) {
  return (
    <section className="dend" id="fin" aria-labelledby="dg-fin">
      <div className="dend__scene" aria-hidden="true">
        {place && <PlaceImage place={place} lazy />}
        <span className="dend__egg">
          <EggArt place={place} egg={view.egg} lazy />
        </span>
      </div>
      <div className="dend__in">
        <p className="dend__k">{s.end}</p>
        <h2 className="dend__n" id="dg-fin">
          {s.yours(view.title)}
        </h2>
        <Rewards rewards={view.rewards} rewardItems={view.rewardItems} />
      </div>
      {/* Por aquí baja el camino hasta el huevo. */}
      <div className="dend__way" />
      <WhichNext eggs={view.eggs} />
    </section>
  )
}

/**
 * Las paradas, siempre a mano: abajo desde 64rem y arriba en el móvil. Con JavaScript, el botón
 * abre lo que hace falta en un panel, desde cualquier punto del camino.
 */
export function DofusBar({
  view,
}: {
  view: Pick<DofusGuideView, 'bar' | 'needs' | 'egg' | 'stops'>
}) {
  const { bar, needs, egg, stops } = view
  const bag = GAME_ICONS.bag
  return (
    <>
      <nav className="dbar" aria-label={s.bar}>
        <div className="dbar__in">
          {needs && (
            <button type="button" className="dbar__needs" aria-haspopup="dialog">
              {/* eslint-disable-next-line @next/next/no-img-element -- icono ya convertido */}
              <img src={bag.src} width={bag.size} height={bag.size} alt="" />
              <span>{needs.title}</span>
            </button>
          )}
          {/* «Encima del juego», cuando su botón de la llegada ya no se ve; lo llena DofusOverlay. */}
          {hasQuests(stops) && <span className="dbar__enc" data-overlay-bar />}
          <ol role="list" className="dbar__stops">
            <li>
              <a href="#contenido" className="dbar__start" title={s.barStart} aria-current="step">
                <span className="sr-only">{s.barStart}</span>
              </a>
            </li>
            {bar.map(({ id, label }, index) => (
              <li key={id}>
                <a href={`#${id}`} title={label}>
                  <span className="dbar__n" aria-hidden="true">
                    {index + 1}
                  </span>
                  <span className="sr-only">{label}</span>
                </a>
              </li>
            ))}
            <li>
              <a href="#fin" className="dbar__egg" title={s.barEnd}>
                {egg && <Picture image={egg} alt="" priority />}
                <span className="sr-only">{s.barEnd}</span>
              </a>
            </li>
          </ol>
        </div>
      </nav>
      {needs && (
        <dialog className="dpanel" aria-labelledby="dg-panel">
          <div className="dpanel__head">
            <h2 id="dg-panel">{needs.title}</h2>
            <button type="button" className="dpanel__x" aria-label={s.close}>
              <CloseIcon />
            </button>
          </div>
          <div className="dpanel__list" />
        </dialog>
      )}
    </>
  )
}
