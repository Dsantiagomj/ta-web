import { Lockup } from '@/components/brand/Lockup'
import { ThemePicker } from '@/components/theme-picker/ThemePicker'
import { ChevronIcon } from '@/components/ui/ChevronIcon'
import type { MembersMode } from '@/lib/members/flags'
import type { PageNavItem } from '@/lib/pages/page'
import { DEFAULT_THEME, type Mode, type Theme } from '@/lib/theme/theme'

import { AccountSlot } from './AccountSlot'
import { HeaderIsland } from './HeaderIsland'
import { MenuIcon, SearchIcon } from './icons'
import { hasPanel, type MenuData, menuSections } from './menu-sections'
import { type Section, SECTIONS, searchIndex } from './nav'
import { NewsButton, NewsDot } from './scenes/News'
import { Scene, sceneKeys, ScenePlaces } from './scenes/Scene'
import { Sheet } from './scenes/Sheet'
import { siteShellStrings as s } from './strings'
import './site.css'

/**
 * La cabecera de todo el sitio (docs/agents/design/shell.md, Header): el logo, las secciones de
 * «Navegación» en su orden y con sus nombres (sin las «Próximamente»), la búsqueda, las novedades,
 * «Apariencia», la cuenta y, por debajo de 1200px, el menú del móvil. Cada sección abre bajo la barra una escena
 * del juego con lo suyo. Todo se pinta en el servidor; la isla abre la búsqueda y el menú, y las
 * escenas llegan con scenes/scenes-ui.ts la primera vez que se usan.
 */
export function SiteHeader({
  pages = [],
  initialMode,
  initialTheme = DEFAULT_THEME,
  sections = SECTIONS,
  accounts = 'off',
  ...rest
}: Omit<MenuData, 'sections'> & {
  /** Las páginas sueltas, solo para la búsqueda (loadPageNav). */
  pages?: PageNavItem[]
  initialMode: Mode
  /** El tema con el que se pinta en el servidor (el de por defecto); sin él, el mismo. */
  initialTheme?: Theme
  /** Las secciones de «Navegación», en su orden y sin las ocultas (resolveNavigation). */
  sections?: Section[]
  /**
   * El modo de las cuentas de miembros (`membersMode`). `off`: no sale nada ni se pide /api/me.
   * `on`: el botón de cuenta entre «Apariencia» y el menú, con «Entrar» para quien no ha entrado.
   * `beta`: solo quien ya tiene sesión ve el botón; nadie más ve ninguna entrada.
   */
  accounts?: MembersMode
}) {
  const data = { sections, ...rest }
  return (
    <>
      <a className="skip-link" href="#contenido">
        {s.skip}
      </a>
      <header className="site-hdr" data-site-header>
        <div className="site-hdr__in">
          <Lockup />
          <nav className="site-nav" aria-label={s.nav}>
            <ul role="list">
              {menuSections(sections).map((sec) => (
                <li key={sec.key} className="site-nav__item" data-section={sec.key}>
                  {hasPanel(sec) ? (
                    <>
                      <button
                        type="button"
                        className="np"
                        aria-expanded="false"
                        aria-controls={`menu-${sec.key}`}
                        data-opens={sec.key}
                      >
                        {sec.label}
                        <ChevronIcon />
                      </button>
                      <Scene sec={sec} {...data} />
                    </>
                  ) : (
                    <a className="np" href={sec.href}>
                      {sec.label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </nav>
          <div className="site-hdr__act">
            <button type="button" className="spill" aria-label={s.searchLabel} data-open-search>
              <SearchIcon />
              <span>{s.search}</span>
              {/* Con un espacio: el nombre del botón es lo que se lee en él. */}{' '}
              <kbd>{s.searchShortcut}</kbd>
            </button>
            <NewsButton />
            <ThemePicker initialTheme={initialTheme} initialMode={initialMode} />
            {accounts !== 'off' && <AccountSlot mode={accounts} />}
            <button
              type="button"
              className="ib burger"
              aria-label={s.menu}
              aria-haspopup="dialog"
              aria-controls="site-sheet"
              data-open-sheet
            >
              <MenuIcon />
              <NewsDot />
            </button>
          </div>
        </div>
        <i className="site-hdr__mark" aria-hidden="true" />
        <ScenePlaces
          keys={[...sceneKeys(sections), 'novedades', ...(accounts === 'off' ? [] : ['cuenta'])]}
        />
      </header>
      <div className="site-veil" aria-hidden="true" />
      <Sheet signUp={accounts === 'on'} {...data} />
      <HeaderIsland index={searchIndex(data.dofus, data.checklists, pages, sections)} />
    </>
  )
}
