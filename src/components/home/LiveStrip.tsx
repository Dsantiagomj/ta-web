import { TORRE_AVATAR } from '@/components/game/game-icons'
import { SocialIcon } from '@/components/site/icons'
import { NEW_TAB, NewTabNote } from '@/components/site/NewTab'
import { StaticImg } from '@/components/site/StaticImg'
import type { LiveState } from '@/lib/site/live'
import { siteSettingsDefaults } from '@/lib/site-copy/defaults'

import { homeStrings } from './strings'

const s = homeStrings.live

/**
 * Lo primero bajo la cabecera mientras Torre está en directo (prototipo A, «Franja»: una franja
 * fina de borde a borde, no una tarjeta): su cara con el aro de Twitch, el titular, el título
 * del directo en una línea y el botón violeta. En el móvil, una sola línea sin el título, para
 * que la búsqueda siga en la primera pantalla. Sin directo, nada. El canal es el de Twitch de
 * «Ajustes del sitio».
 */
export function LiveStrip({
  live,
  twitch = siteSettingsDefaults.socials.twitch,
}: {
  live: LiveState
  twitch?: { url: string; handle: string }
}) {
  if (!live.live) return null
  return (
    <section className="live" aria-label={s.label}>
      <a className="live__card" href={twitch.url} {...NEW_TAB}>
        <span className="home-wrap live__in">
          <StaticImg
            className="live__face"
            src={TORRE_AVATAR.src}
            width={40}
            height={40}
            fetchPriority="low"
          />
          <span className="live__txt">
            <span className="live__t">{s.title}</span>
            {live.title && <span className="live__title">{live.title}</span>}
          </span>
          <span className="live__go">
            <SocialIcon name="twitch" className="live__icon" />
            <span>
              {s.go}
              <span className="live__more">{s.goMore}</span>
            </span>
          </span>
        </span>
        <NewTabNote />
      </a>
    </section>
  )
}
