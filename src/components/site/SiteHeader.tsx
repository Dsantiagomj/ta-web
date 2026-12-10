import type { CSSProperties, ReactNode } from 'react'

import { Lockup } from '@/components/brand/Lockup'
import { ModeToggle } from '@/components/mode-toggle/ModeToggle'
import { ThemePicker } from '@/components/theme-picker/ThemePicker'
import { Amount } from '@/components/ui/Amount'
import { iconSize } from '@/components/ui/icon-size'
import type { MembersMode } from '@/lib/members/flags'
import type { PageNavItem } from '@/lib/pages/page'
import type { SiteSocials } from '@/lib/site-copy/defaults'
import { DEFAULT_THEME, type Mode, type Theme } from '@/lib/theme/theme'

import { AccountSlot } from './AccountSlot'
import { HeaderIsland } from './HeaderIsland'
import { KofiHeaderButton } from './Kofi'
import { NEW_TAB } from './NewTab'
import { ArrowIcon, ChevronIcon, CloseIcon, MenuIcon, SearchIcon, SocialIcon } from './icons'
import {
  type ChecklistNavItem,
  CLASSES,
  DOFUS_FEATURED,
  type DofusNavItem,
  DUNGEONS,
  featuredChecklists,
  type GameImage,
  KOFI_URL,
  type Section,
  type SectionKey,
  SECTIONS,
  searchIndex,
  section,
  socialLinks,
} from './nav'
import { Soon } from './Soon'
import { StaticImg } from './StaticImg'
import { siteShellStrings as s } from './strings'
import './site.css'

export interface SiteCounts {
  /** Guías de misión publicadas. */
  guides: number
  /** Logros distintos de esas guías. */
  achievements: number
  /** Clases y mazmorras del menú (classLinks, dungeonLinks); sin ellas, las de siempre. */
  classes?: number
  dungeons?: number
}

const p = s.panels
const accent = (sec: Section) => ({ '--color-section': sec.accent }) as CSSProperties

/**
 * Un icono del juego en su hueco, como en el inventario (DESIGN.md, Icon wells). El CSS lo
 * pinta a su tamaño en rem (--icon), así que crece con la fuente raíz.
 */
export function Well({
  image,
  size,
  className,
}: {
  image: GameImage
  size: number
  className?: string
}) {
  const px = Math.min(size, image.size)
  return (
    <span className={`site-well${className ? ` ${className}` : ''}`} aria-hidden="true">
      <StaticImg
        src={image.src}
        width={px}
        height={px}
        alt=""
        loading="lazy"
        style={{ '--icon': iconSize(px, image.size) } as CSSProperties}
      />
    </span>
  )
}

/**
 * Todos los Dofus de la colección de guías, en el orden de Torre: los que aún no tienen guía
 * publicada salen apagados y sin enlace.
 */
function EggGrid({ dofus: list }: { dofus: DofusNavItem[] }) {
  return (
    <ul className="art-grid art-grid--eggs" role="list">
      {list.map((dofus) => {
        const egg = dofus.image ? (
          <StaticImg src={dofus.image.src} width={44} height={44} alt="" loading="lazy" />
        ) : (
          <span className="egg-none" aria-hidden="true" />
        )
        return (
          <li key={dofus.name}>
            {!dofus.href ? (
              <span className="egg-soon" aria-disabled="true">
                {egg}
                <span>{dofus.name}</span>
                <span className="sr-only">{s.preparing}</span>
              </span>
            ) : (
              <a href={dofus.href}>
                {egg}
                <span>{dofus.name}</span>
              </a>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Las checklists de su colección, en el orden de Torre (loadChecklistNav). Una En preparación
 * enlaza a Squarespace y lo dice al lector de pantalla; sin enlace, sale apagada. Sin
 * ninguna, el panel y el móvil no pintan el bloque. Exportada para probar sus claves.
 */
export function ChecklistCards({
  checklists,
  compact = false,
}: {
  checklists: ChecklistNavItem[]
  compact?: boolean
}) {
  const px = compact ? 30 : 60
  return (
    <ul className={compact ? 'chk-mini' : 'chk'} role="list">
      {checklists.map((c) => {
        const inner = (
          <>
            {c.image ? (
              <StaticImg src={c.image.src} width={px} height={px} alt="" loading="lazy" />
            ) : (
              <span className="chk__none" aria-hidden="true" />
            )}
            <span>
              <span className="chk__t">{c.name}</span>
              {c.href && c.legacy && <span className="sr-only">{s.legacyChecklist}</span>}
              {!c.href && <span className="sr-only">{s.preparing}</span>}
              {c.description && <span className="chk__d">{c.description}</span>}
            </span>
          </>
        )
        return (
          <li key={c.slug}>
            {c.href ? (
              <a href={c.href}>{inner}</a>
            ) : (
              <span className="chk__off" aria-disabled="true">
                {inner}
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function AllLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="all-link" href={href}>
      {children}
      <ArrowIcon />
    </a>
  )
}

function Blurb({ parts, value }: { parts: readonly [string, string, ...string[]]; value: string }) {
  return (
    <>
      {parts[0]}
      <b>{value}</b>
      {parts[1]}
    </>
  )
}

function MisionesBody() {
  return (
    <>
      <button type="button" className="scta" data-open-search>
        <SearchIcon />
        <span>
          <span className="scta__t">{p.misionesSearch}</span>
          <span className="scta__d">{p.misionesSearchHint}</span>
        </span>
        <kbd>{s.searchShortcut}</kbd>
      </button>
      <AllLink href={section('misiones').href}>{p.misionesAll}</AllLink>
    </>
  )
}

function MisionesBlurb({ counts }: { counts: SiteCounts }) {
  const [middle, end] = p.misionesBlurb(counts.guides, counts.achievements)
  return (
    <>
      <b>
        <Amount value={counts.guides} />
      </b>
      {middle}
      <b>
        <Amount value={counts.achievements} />
      </b>
      {end}
    </>
  )
}

/** La frase de Torre bajo el nombre; sin ella, la cifra de la sección. */
function sectionBlurb(sec: Section, counts: SiteCounts): ReactNode {
  if (sec.description) return sec.description
  switch (sec.key) {
    case 'misiones':
      return <MisionesBlurb counts={counts} />
    case 'clases':
      return <Blurb parts={p.clasesBlurb} value={String(counts.classes ?? CLASSES.length)} />
    case 'mazmorras':
      return <Blurb parts={p.mazmorrasBlurb} value={String(counts.dungeons ?? DUNGEONS.length)} />
    default:
      return null
  }
}

/** La ficha de la sección a la izquierda del panel: icono, nombre y cifras. */
function SectionTile({ sec, counts }: { sec: Section; counts: SiteCounts }) {
  return (
    <div className="panel__tile">
      <Well image={sec.icon} size={46} className="site-well--xl" />
      <p className="panel__t">{sec.title}</p>
      <p className="panel__d">{sectionBlurb(sec, counts)}</p>
    </div>
  )
}

/**
 * Dofus y checklists en un solo panel: la guía de los Dofus, las checklists y el enlace a su
 * índice a la izquierda; todos los huevos y el enlace a todas las guías a la derecha.
 */
function DofusPanel({
  dofus: list,
  checklists,
  featured,
}: {
  dofus: DofusNavItem[]
  checklists: ChecklistNavItem[]
  featured: GameImage[]
}) {
  const dofus = section('dofus')
  return (
    <>
      <div className="panel__tile panel__tile--hub">
        <p className="panel__h">{p.dofusFeatured}</p>
        <a className="feat" href={dofus.href}>
          <span className="feat__art" aria-hidden="true">
            {featured.map((image) => (
              <StaticImg
                key={image.src}
                src={image.src}
                width={60}
                height={60}
                alt=""
                loading="lazy"
              />
            ))}
          </span>
          <span>
            <span className="feat__t">{p.dofusFeaturedTitle}</span>
            <span className="feat__d">{p.dofusFeaturedText}</span>
          </span>
        </a>
        {checklists.length > 0 && (
          <>
            <p className="panel__h">{p.checklists}</p>
            <ChecklistCards checklists={checklists} compact />
            <AllLink href={section('checklists').href}>{p.checklistsSeeAll}</AllLink>
          </>
        )}
      </div>
      <div className="panel__body">
        <p className="panel__h">{p.dofusAll}</p>
        <EggGrid dofus={list} />
        <AllLink href={dofus.href}>{p.dofusSeeAll}</AllLink>
      </div>
    </>
  )
}

/** Las secciones del menú de arriba y del móvil: Checklists va dentro del panel de Dofus. */
const menuSections = (sections: Section[]) => sections.filter((sec) => sec.key !== 'checklists')

/**
 * Las checklists del panel de Dofus y del móvil: las primeras del menú (featuredChecklists),
 * las demás tras «Ver todas las checklists». Ninguna si Torre ocultó Checklists o la puso
 * «Próximamente» en «Navegación», como hace el pie con su enlace.
 */
const menuChecklists = (sections: Section[], checklists: ChecklistNavItem[]) =>
  sections.some((sec) => sec.key === 'checklists' && !sec.soon)
    ? featuredChecklists(checklists)
    : []

/**
 * Las secciones que abren un panel. Las demás, si no están «Próximamente», son un enlace a su
 * página (Clases y Mazmorras, mientras no tengan panel).
 */
const hasPanel = (sec: Section) => !sec.soon && (sec.key === 'misiones' || sec.key === 'dofus')

type PanelProps = {
  sec: Section
  counts: SiteCounts
  dofus: DofusNavItem[]
  checklists: ChecklistNavItem[]
  featured?: GameImage[]
}

function PanelContent({ sec, counts, dofus, checklists, featured = DOFUS_FEATURED }: PanelProps) {
  return sec.key === 'dofus' ? (
    <DofusPanel dofus={dofus} checklists={checklists} featured={featured} />
  ) : (
    <>
      <SectionTile sec={sec} counts={counts} />
      <div className="panel__body">
        <MisionesBody />
      </div>
    </>
  )
}

function Panel(props: PanelProps) {
  return (
    <div className={`panel panel--${props.sec.key}`} id={`menu-${props.sec.key}`} hidden>
      <PanelContent {...props} />
    </div>
  )
}

/** Un panel del menú abierto y quieto, para el catálogo /sistema. */
export function MenuPanelPreview({
  sectionKey,
  counts,
  dofus,
  checklists,
}: {
  sectionKey: SectionKey
  counts: SiteCounts
  dofus: DofusNavItem[]
  checklists: ChecklistNavItem[]
}) {
  const sec = section(sectionKey)
  return (
    <div className={`panel panel--static panel--${sec.key}`} style={accent(sec)}>
      <PanelContent sec={sec} counts={counts} dofus={dofus} checklists={checklists} />
    </div>
  )
}

function SheetSection({
  sec,
  counts,
  dofus: list,
  checklists,
  open,
}: PanelProps & { open: boolean }) {
  const dofus = sec.key === 'dofus'
  const id = `sheet-${sec.key}`
  const blurb = sectionBlurb(sec, counts)
  if (sec.soon) {
    return (
      <li className="stile" style={accent(sec)}>
        <div className="stile__b stile__b--soon" aria-disabled="true">
          <Well image={sec.icon} size={36} className="site-well--lg" />
          <span className="stile__x">
            <span className="stile__t">
              {sec.title} <Soon />
            </span>
            {blurb && <span className="stile__d">{blurb}</span>}
          </span>
        </div>
      </li>
    )
  }
  if (!hasPanel(sec)) {
    return (
      <li className="stile" style={accent(sec)}>
        <a className="stile__b" href={sec.href}>
          <Well image={sec.icon} size={36} className="site-well--lg" />
          <span className="stile__x">
            <span className="stile__t">{sec.title}</span>
            {blurb && <span className="stile__d">{blurb}</span>}
          </span>
        </a>
      </li>
    )
  }
  return (
    <li className="stile" style={accent(sec)}>
      <button type="button" className="stile__b" aria-expanded={open} aria-controls={id}>
        <Well image={sec.icon} size={36} className="site-well--lg" />
        <span className="stile__x">
          <span className="stile__t">{dofus ? s.sheet.dofusTitle : sec.title}</span>
          {blurb && <span className="stile__d">{blurb}</span>}
        </span>
        <ChevronIcon className="stile__c" />
      </button>
      <div className="stile__p" id={id} hidden={!open}>
        {dofus ? (
          <>
            {checklists.length > 0 && (
              <>
                <ChecklistCards checklists={checklists} />
                <AllLink href={section('checklists').href}>{p.checklistsSeeAll}</AllLink>
              </>
            )}
            <EggGrid dofus={list} />
            <AllLink href={sec.href}>{p.dofusSeeAll}</AllLink>
          </>
        ) : (
          <MisionesBody />
        )}
      </div>
    </li>
  )
}

function Sheet({
  counts,
  dofus,
  checklists,
  socials,
  sections,
}: {
  counts: SiteCounts
  dofus: DofusNavItem[]
  checklists: ChecklistNavItem[]
  socials?: SiteSocials
  sections: Section[]
}) {
  const nav = menuSections(sections)
  const shown = menuChecklists(sections, checklists)
  // Abierta de entrada, la primera que tiene panel.
  const open = nav.find(hasPanel)?.key
  return (
    <dialog className="sheet" id="site-sheet" aria-label={s.menu}>
      <div className="sheet__top">
        <Lockup />
        <button type="button" className="ib" aria-label={s.closeMenu} data-close-sheet autoFocus>
          <CloseIcon />
        </button>
      </div>
      <div className="sheet__body">
        <ul className="stiles" role="list">
          {nav.map((sec) => (
            <SheetSection
              key={sec.key}
              sec={sec}
              counts={counts}
              dofus={dofus}
              checklists={shown}
              open={sec.key === open}
            />
          ))}
        </ul>
        <ul className="sheet__soc" role="list">
          {socialLinks(socials).map((so) => (
            <li key={so.key}>
              <a href={so.href} {...NEW_TAB} aria-label={`${so.name}${s.newTab}`}>
                <SocialIcon name={so.key} />
              </a>
            </li>
          ))}
          <li>
            <a
              href={socials?.kofi.url ?? KOFI_URL}
              {...NEW_TAB}
              aria-label={`${s.socials.kofi}${s.newTab}`}
            >
              <SocialIcon name="kofi" />
            </a>
          </li>
        </ul>
      </div>
    </dialog>
  )
}

/**
 * La cabecera de todo el sitio (DESIGN.md, Layout: Header): el logo Sello, un desplegable
 * por sección con su ficha y su arte (Dofus y checklists comparten panel), en el orden y con
 * los nombres de «Navegación», el Ko-fi de Torre, la búsqueda con Ctrl K, el selector de tema,
 * el interruptor de modo y, por debajo de 1200px, el menú del móvil. Todo se pinta en el
 * servidor; la isla abre y cierra los paneles, el menú y la búsqueda.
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
  /** Las redes de «Ajustes del sitio», para el Ko-fi y el menú del móvil; sin ellas, las de siempre. */
  socials?: SiteSocials
  /** Las secciones de «Navegación», en su orden y sin las ocultas (resolveNavigation). */
  sections?: Section[]
  /** Los huevos de la tarjeta de las guías de Dofus, de «Navegación». */
  featured?: GameImage[]
  /**
   * El modo de las cuentas de miembros (`membersMode`). `off`: no sale nada ni se pide /api/me.
   * `on`: el botón de cuenta entre el modo y el menú, con «Entrar» para quien no ha entrado.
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
          <Lockup />
          <nav className="site-nav" aria-label={s.nav}>
            <ul role="list">
              {menuSections(sections).map((sec) =>
                sec.soon ? (
                  <li
                    key={sec.key}
                    className="site-nav__item"
                    data-section={sec.key}
                    style={accent(sec)}
                  >
                    <span className="np np--soon" aria-disabled="true">
                      <StaticImg
                        className="np__i"
                        src={sec.icon.src}
                        width={22}
                        height={22}
                        alt=""
                      />
                      {sec.label} <Soon />
                    </span>
                  </li>
                ) : !hasPanel(sec) ? (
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
          <div className="site-hdr__act">
            {/* Junto a la búsqueda; en el móvil no sale, porque lo cubre el flotante. */}
            <KofiHeaderButton url={socials?.kofi.url ?? KOFI_URL} />
            <button type="button" className="spill" data-open-search>
              <SearchIcon />
              <span>{s.search}</span>
              <kbd>{s.searchShortcut}</kbd>
            </button>
            <button type="button" className="ib sbtn" aria-label={s.searchLabel} data-open-search>
              <SearchIcon />
            </button>
            <ThemePicker initialTheme={initialTheme} initialMode={initialMode} />
            <ModeToggle initialMode={initialMode} />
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
