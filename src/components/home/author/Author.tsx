import { ArrowIcon, SocialIcon } from '@/components/site/icons'
import { social } from '@/components/site/nav'
import { NEW_TAB, NewTabNote } from '@/components/site/NewTab'
import { Picture } from '@/components/ui/Picture'
import type { LiveState } from '@/lib/site/live'
import {
  indexTextDefaults,
  type IndexTexts,
  type SiteSocials,
  siteSettingsDefaults,
} from '@/lib/site-copy/defaults'

import { TORRE } from '../art'
import { landscape } from '../scene-art'
import { SceneImg } from '../SceneImg'
import { homeStrings } from '../strings'

const s = homeStrings.author
const CHANNELS = ['twitch', 'kick', 'youtube'] as const

/**
 * «Las guías son de Torre» (docs/agents/design/home.md): su retrato delante de su zona, su frase, una sola invitación (el
 * Discord) y si está en directo. Sin directo, un aviso pequeño sobre los canales; en directo,
 * un titular con el enlace. Por eso el pie de la portada no repite a Torre ni sus canales.
 * Los textos son de «Portada e índices» y las redes, de «Ajustes del sitio».
 */
export function Author({
  live,
  texts = indexTextDefaults.home.author,
  socials = siteSettingsDefaults.socials,
}: {
  live: LiveState
  texts?: IndexTexts['home']['author']
  socials?: SiteSocials
}) {
  const channels = CHANNELS.map((key) => social(key, socials))
  return (
    <section className="home-sec author" aria-labelledby="h-torre">
      <div className="author__land" aria-hidden="true">
        <SceneImg art={landscape('torre')} sizes="(min-width: 64rem) 120vw, 300vw" />
      </div>
      <div className="home-wrap author__in">
        <div className="author__art">
          <Picture
            image={TORRE}
            alt={s.portrait}
            sizes="(min-width: 64rem) 34rem, 15rem"
            className="author__img"
          />
        </div>
        <div className="author__txt">
          <h2 id="h-torre" className="home-h2 rv">
            {texts.title}
          </h2>
          <p className="author__lead rv">{texts.lead}</p>
          <a className="join" href={social('discord', socials).href} {...NEW_TAB}>
            <span className="join__icon" aria-hidden="true">
              <SocialIcon name="discord" />
            </span>
            <span className="join__txt">
              <span className="join__t">{texts.join}</span>
              <span className="join__d">{texts.joinText}</span>
            </span>
            <ArrowIcon className="join__go" />
            <NewTabNote />
          </a>
          <div className="stream">
            {live.live ? (
              <div className="stream__on">
                <span className="stream__dot" aria-hidden="true" />
                <p className="stream__txt">
                  <span className="stream__t">{s.liveTitle}</span>
                  {live.title && <span className="stream__d">«{live.title}»</span>}
                </p>
                <a className="stream__go" href={social('twitch', socials).href} {...NEW_TAB}>
                  {s.liveGo}
                  <ArrowIcon className="stream__arrow" />
                  <NewTabNote />
                </a>
              </div>
            ) : (
              <p className="stream__off">
                <span className="stream__dot stream__dot--off" aria-hidden="true" />
                <span>
                  <strong>{texts.offlineTitle}</strong>
                  {` ${texts.offlineText}`}
                </span>
              </p>
            )}
            <ul className="chan" role="list">
              {channels.map((channel) => (
                <li key={channel.key}>
                  <a href={channel.href} {...NEW_TAB}>
                    <span className="chan__icon" aria-hidden="true">
                      <SocialIcon name={channel.key} />
                    </span>
                    <span className="chan__txt">
                      <span className="chan__n">{channel.name}</span>
                      <span className="chan__h">
                        {channel.handle}
                        {s.channels[channel.key as 'twitch' | 'kick' | 'youtube']}
                      </span>
                    </span>
                    <NewTabNote />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
