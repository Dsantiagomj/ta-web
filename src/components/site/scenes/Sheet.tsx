import { Lockup } from '@/components/brand/Lockup'
import { SceneImg } from '@/components/home/SceneImg'
import { ENTRAR } from '@/components/members/entrar/links'
import { cx } from '@/components/ui/cx'
import { NEWS_PATH } from '@/lib/news/path'

import { CloseIcon, SocialIcon } from '../icons'
import { hasPanel, type MenuData, menuSections } from '../menu-sections'
import { KOFI_URL, MORE_PAGES, type Section, social, socialLinks } from '../nav'
import { NEW_TAB, NewTabNote } from '../NewTab'
import { siteShellStrings as s } from '../strings'
import { NewsStrip } from './News'
import { stripArt } from './places'
import { SceneBody, SceneGo } from './SceneBody'
import { Strip } from './Strip'

/** La franja de una sección. */
function SectionStrip({ sec, at, ...data }: MenuData & { sec: Section; at: number }) {
  const { place, phone, who } = stripArt(sec)
  return (
    <Strip
      at={at}
      id={`sheet-${sec.key}`}
      label={sec.label}
      place={place}
      phone={phone}
      who={
        <SceneImg
          art={who}
          className={cx('strip__who', who.width === who.height && 'strip__who--thing')}
        />
      }
      href={sec.href}
    >
      {hasPanel(sec) && (
        <>
          <SceneBody sec={sec} {...data} />
          <SceneGo sec={sec} socials={data.socials} />
        </>
      )}
    </Strip>
  )
}

/** Las que no tienen su franja: Novedades sí la tiene. */
const MORE = MORE_PAGES.filter(({ href }) => href !== NEWS_PATH)

/**
 * El menú del móvil: una franja por sección y otra de Novedades y, debajo, la cuenta, lo demás del
 * sitio y las redes.
 */
export function Sheet({ signUp, ...data }: MenuData & { signUp: boolean }) {
  const { socials } = data
  const sections = menuSections(data.sections)
  const discord = social('discord', socials)
  return (
    <dialog className="sheet" id="site-sheet" aria-label={s.menu}>
      <div className="sheet__top">
        <Lockup />
        <button type="button" className="ib" aria-label={s.closeMenu} data-close-sheet autoFocus>
          <CloseIcon />
        </button>
      </div>
      <div className="sheet__body">
        <ul className="strips" role="list">
          {sections.map((sec, i) => (
            <SectionStrip key={sec.key} sec={sec} at={i} {...data} />
          ))}
          <NewsStrip at={sections.length} />
        </ul>
        <div className="sheet__foot">
          {/* Con la sesión abierta no se ve (html[data-member]). */}
          {signUp && (
            <p className="sheet__in">
              <a className="sheet__new" href={ENTRAR.signUp}>
                {s.scenes.signUp}
              </a>
              <a href={ENTRAR.signIn}>{s.scenes.signIn}</a>
            </p>
          )}
          <ul className="sheet__more" role="list">
            {MORE.map(({ name, href }) => (
              <li key={href}>
                <a href={href}>{name}</a>
              </li>
            ))}
            {[discord, { name: s.socials.kofi, href: socials?.kofi.url ?? KOFI_URL }].map(
              ({ name, href }) => (
                <li key={href}>
                  <a href={href} {...NEW_TAB}>
                    {name}
                    <NewTabNote />
                  </a>
                </li>
              ),
            )}
          </ul>
          <ul className="sheet__soc" role="list">
            {socialLinks(socials)
              .filter(({ key }) => key !== 'discord')
              .map(({ key, name, href }) => (
                <li key={key}>
                  <a href={href} {...NEW_TAB} aria-label={`${name}${s.newTab}`}>
                    <SocialIcon name={key} />
                  </a>
                </li>
              ))}
          </ul>
        </div>
      </div>
    </dialog>
  )
}
