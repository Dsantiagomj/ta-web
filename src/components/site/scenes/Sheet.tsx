import type { CSSProperties } from 'react'

import { Lockup } from '@/components/brand/Lockup'
import { SceneImg } from '@/components/home/SceneImg'
import { ENTRAR } from '@/components/members/entrar/links'
import { ChevronIcon } from '@/components/ui/ChevronIcon'
import { cx } from '@/components/ui/cx'

import { CloseIcon, SocialIcon } from '../icons'
import { hasPanel, type MenuData, menuSections } from '../menu-sections'
import { KOFI_URL, MORE_PAGES, type Section, social, socialLinks } from '../nav'
import { NEW_TAB, NewTabNote } from '../NewTab'
import { siteShellStrings as s } from '../strings'
import { stripArt } from './places'
import { SceneBody, SceneGo } from './SceneBody'

/** Una sección: una franja de su sitio del juego que se abre ahí mismo, o un enlace a su página. */
function Strip({ sec, at, ...data }: MenuData & { sec: Section; at: number }) {
  const { place, phone, who } = stripArt(sec)
  const face = (
    <>
      <picture>
        {phone && <source media="(max-width: 30rem)" srcSet={phone.src} />}
        <SceneImg
          art={place}
          sizes="100vw"
          className={cx('strip__land', phone && 'strip__land--phone')}
        />
      </picture>
      <SceneImg
        art={who}
        className={cx('strip__who', who.width === who.height && 'strip__who--thing')}
      />
      <b>{sec.label}</b>
    </>
  )
  const id = `sheet-${sec.key}`
  return (
    <li className="strip" style={{ '--i': at } as CSSProperties}>
      {hasPanel(sec) ? (
        <>
          <button type="button" className="strip__b" aria-expanded="false" aria-controls={id}>
            {face}
            <ChevronIcon />
          </button>
          <div className="strip__p" id={id} hidden>
            <div className="strip__in">
              <SceneBody sec={sec} {...data} />
              <SceneGo sec={sec} socials={data.socials} />
            </div>
          </div>
        </>
      ) : (
        <a className="strip__b" href={sec.href}>
          {face}
        </a>
      )}
    </li>
  )
}

/** El menú del móvil: una franja por sección y, debajo, la cuenta, lo demás del sitio y las redes. */
export function Sheet({ signUp, ...data }: MenuData & { signUp: boolean }) {
  const { sections, socials } = data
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
          {menuSections(sections).map((sec, i) => (
            <Strip key={sec.key} sec={sec} at={i} {...data} />
          ))}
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
            {MORE_PAGES.map(({ name, href }) => (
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
