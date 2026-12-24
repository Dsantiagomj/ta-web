import { Lockup } from '@/components/brand/Lockup'
import { ThemePicker } from '@/components/theme-picker/ThemePicker'
import { ChevronIcon } from '@/components/ui/ChevronIcon'
import type { MembersMode } from '@/lib/members/flags'
import type { PageNavItem } from '@/lib/pages/page'
import type { SiteSocials } from '@/lib/site-copy/defaults'
import { DEFAULT_THEME, type Mode, type Theme } from '@/lib/theme/theme'

import { AccountSlot } from './AccountSlot'
import { HeaderIsland } from './HeaderIsland'
import { MenuIcon, SearchIcon } from './icons'
import { Panel } from './MenuPanel'
import { accent, hasPanel, menuChecklists, menuSections, type SiteCounts } from './menu-sections'
import { Sheet } from './MenuSheet'
import {
  type ChecklistNavItem,
  DOFUS_FEATURED,
  type DofusNavItem,
  type GameImage,
  type Section,
  SECTIONS,
  searchIndex,
} from './nav'
import { StaticImg } from './StaticImg'
import { siteShellStrings as s } from './strings'
import './site.css'

/**
 * La cabecera de todo el sitio (DESIGN.md, Layout: Header): el logo Sello, un desplegable
 * por sección con su ficha y su arte (Dofus y checklists comparten panel), en el orden y con
 * los nombres de «Navegación» (sin las «Próximamente»), la búsqueda con Ctrl K en el centro,
 * «Apariencia» (tema y modo en un desplegable) y, por debajo de 1200px, el menú del móvil. El
 * Ko-fi ya no va aquí: quedan el flotante y el del pie. Todo se pinta en el servidor; la isla
 * abre y cierra los paneles, el menú y la búsqueda.
 */
export function SiteHeader({
  counts,
  dofus,
  checklists,
  pages = [],
  initialMode,
  initialTheme = DEFAULT_THEME,
  socials,
  sections = SECTIONS,
  featured = DOFUS_FEATURED,
  accounts = 'off',
}: {
  counts: SiteCounts
  /** Los Dofus de la colección de guías, para el panel y la búsqueda (loadDofusNav). */
  dofus: DofusNavItem[]
  /** Las checklists de su colección, para el panel y la búsqueda (loadChecklistNav). */
  checklists: ChecklistNavItem[]
  /** Las páginas sueltas, solo para la búsqueda (loadPageNav). */
  pages?: PageNavItem[]
  initialMode: Mode
  /** El tema con el que se pinta en el servidor (el de por defecto); sin él, el mismo. */
  initialTheme?: Theme
  /** Las redes de «Ajustes del sitio», para el menú del móvil; sin ellas, las de siempre. */
  socials?: SiteSocials
  /** Las secciones de «Navegación», en su orden y sin las ocultas (resolveNavigation). */
  sections?: Section[]
  /** Los huevos de la tarjeta de las guías de Dofus, de «Navegación». */
  featured?: GameImage[]
  /**
   * El modo de las cuentas de miembros (`membersMode`). `off`: no sale nada ni se pide /api/me.
   * `on`: el botón de cuenta entre «Apariencia» y el menú, con «Entrar» para quien no ha entrado.
   * `beta`: solo quien ya tiene sesión ve el botón; nadie más ve ninguna entrada.
   */
  accounts?: MembersMode
}) {
  return (
    <>
      <a className="skip-link" href="#contenido">
        {s.skip}
      </a>
      <header className="site-hdr" data-site-header>
        <div className="site-hdr__in">
          <div className="site-hdr__l">
            <Lockup />
            <nav className="site-nav" aria-label={s.nav}>
              <ul role="list">
                {menuSections(sections).map((sec) =>
                  !hasPanel(sec) ? (
                    <li
                      key={sec.key}
                      className="site-nav__item"
                      data-section={sec.key}
                      style={accent(sec)}
                    >
                      <a className="np" href={sec.href}>
                        <StaticImg
                          className="np__i"
                          src={sec.icon.src}
                          width={22}
                          height={22}
                          alt=""
                        />
                        {sec.label}
                      </a>
                    </li>
                  ) : (
                    <li
                      key={sec.key}
                      className="site-nav__item"
                      data-section={sec.key}
                      style={accent(sec)}
                    >
                      <button
                        type="button"
                        className="np"
                        aria-expanded="false"
                        aria-controls={`menu-${sec.key}`}
                      >
                        <StaticImg
                          className="np__i"
                          src={sec.icon.src}
                          width={22}
                          height={22}
                          alt=""
                        />
                        {sec.label}
                        <ChevronIcon className="np__c" />
                      </button>
                      <Panel
                        sec={sec}
                        counts={counts}
                        dofus={dofus}
                        checklists={menuChecklists(sections, checklists)}
                        featured={featured}
                      />
                    </li>
                  ),
                )}
              </ul>
            </nav>
          </div>
          {/* La búsqueda, en el centro exacto de la barra (site.css, .site-hdr__in). */}
          <div className="site-hdr__c">
            <button type="button" className="spill" data-open-search>
              <SearchIcon />
              <span>
                {s.search}
                <span className="spill__hint" aria-hidden="true">
                  {s.searchPillHint}
                </span>
              </span>
              <kbd>{s.searchShortcut}</kbd>
            </button>
          </div>
          <div className="site-hdr__act">
            <button type="button" className="ib sbtn" aria-label={s.searchLabel} data-open-search>
              <SearchIcon />
            </button>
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
            </button>
          </div>
        </div>
      </header>
      <Sheet
        counts={counts}
        dofus={dofus}
        checklists={checklists}
        socials={socials}
        sections={sections}
      />
      <HeaderIsland index={searchIndex(dofus, checklists, pages, sections)} />
    </>
  )
}
