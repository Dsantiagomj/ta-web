import { Lock } from './icons'
import { placeText } from './logic'
import { TargetArt } from './PostRow'
import { gateStrings as g } from './publish-strings'
import { boardStrings as s } from './strings'
import type { PlaceView } from './types'

/** Un enlace normal: `next/link` pesaría en un trozo que se baja aparte. */
const PREMIUM_HREF = '/premium'

/** Publicar es de Premium: lo que ve una cuenta gratis. `onList`, si hay a quién responder. */
export function Gate({ place, onList }: { place?: PlaceView | null; onList?: () => void }) {
  const target = place?.targets[0]
  return (
    <div className="tb-form">
      {place && target && (
        <div className="tb-for">
          <TargetArt target={target} size="sm" />
          <p>
            <b>{target.name}</b>
            <span>
              {s.kinds[target.kind]} · {placeText(place)}
            </span>
          </p>
        </div>
      )}
      <div className="tb-gate">
        <Lock />
        <div>
          <h3>{g.title}</h3>
          <p>{g.text}</p>
          <div className="tb-acts">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- carga entera a propósito (DESIGN.md, Motion) */}
            <a className="tb-btn" data-tone="primary" href={PREMIUM_HREF}>
              {g.premium}
            </a>
            {onList && (
              <button type="button" className="tb-btn" onClick={onList}>
                {g.list}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
