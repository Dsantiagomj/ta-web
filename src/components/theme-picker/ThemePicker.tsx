import { Emblem } from '@/components/brand/Emblem'
import { PREMIUM_HREF, premiumStrings } from '@/components/members/premium/PremiumLock'
import { LockIcon } from '@/components/members/row-icons'
import { ModeToggle } from '@/components/mode-toggle/ModeToggle'
import { GearIcon } from '@/components/site/icons'
import { PREMIUM_THEMES } from '@/lib/theme/premium-themes'
import { FREE_THEMES, type Mode, type Theme } from '@/lib/theme/theme'

import {
  modeName,
  themeNames,
  themePickerLabel,
  themePickerStrings as s,
  themeShortNames,
} from './strings'

// «Apariencia», el desplegable de la cabecera (DESIGN.md, Theme picker): un engranaje que abre
// el modo (el interruptor de huevos de siempre) y los temas como muestras. Se pinta en el
// servidor con el tema y el modo por defecto, y HeaderIsland lo pone al día con los de <html>
// al montarse (picker-ui.ts, sync) si el visitante eligió otros; lo que hace (abrir, mover el
// foco, aplicar el tema) está en picker-ui.ts, que HeaderIsland carga con import() al primer
// uso, para no sumar JavaScript a la carga de las páginas de guía (AGENTS.md, Next rules).
// El interruptor de modo es una isla propia (ModeToggle) y sigue montada con el desplegable
// cerrado: su animación y la entrada en diagonal de la página no cambian. Los estilos van en
// theme-picker.css, que importa site.css.
// Los temas van en dos menús: «Tema» (Amakna y Arcano, gratis) y «Premium» (Bonta, Brâkmar y
// Ocre). El HTML es el mismo para todos, así que los de Premium llegan bloqueados (aria-disabled,
// un candado y la frase «Estos temas son de Premium.»); picker-ui.ts los desbloquea cuando <html>
// lleva data-premium (applyPremium, en picker-ui.ts).

export const THEME_MENU_ID = 'tema-menu'
const POP_ID = 'apariencia'
const THEME_TITLE_ID = 'tema-titulo'
const PREMIUM_TITLE_ID = 'tema-premium-titulo'
const PREMIUM_LOCK_ID = 'tema-premium-candado'

function Option({
  option,
  initialTheme,
  initialMode,
  lockId,
}: {
  option: Theme
  initialTheme: Theme
  initialMode: Mode
  /** Solo los de Premium: la frase del candado que los describe. */
  lockId?: string
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={option === initialTheme}
      aria-label={themeNames[option]}
      aria-disabled={lockId ? true : undefined}
      aria-describedby={lockId}
      tabIndex={option === initialTheme ? 0 : -1}
      className="tp-opt"
      data-set-theme={option}
    >
      <span className="tp-sw" data-theme={option} data-mode={initialMode} aria-hidden="true">
        <Emblem size={20} />
      </span>
      {lockId && (
        <span className="tp-opt__lock" aria-hidden="true">
          <LockIcon />
        </span>
      )}
      <span className="tp-name" aria-hidden="true">
        {themeShortNames[option]}
      </span>
    </button>
  )
}

export function ThemePicker({
  initialTheme,
  initialMode,
  idPrefix = '',
}: {
  initialTheme: Theme
  initialMode: Mode
  /** Para pintar varios en una página (el catálogo /sistema) sin repetir ids. */
  idPrefix?: string
}) {
  const popId = `${idPrefix}${POP_ID}`
  const menuId = `${idPrefix}${THEME_MENU_ID}`
  const titleId = `${idPrefix}${THEME_TITLE_ID}`
  const premiumTitleId = `${idPrefix}${PREMIUM_TITLE_ID}`
  const lockId = `${idPrefix}${PREMIUM_LOCK_ID}`
  return (
    <div
      className="tp"
      data-theme-picker
      data-current={initialTheme}
      data-current-mode={initialMode}
    >
      <button
        type="button"
        className="ib tp-btn"
        aria-label={themePickerLabel(initialTheme, initialMode)}
        aria-haspopup="dialog"
        aria-expanded="false"
        aria-controls={popId}
      >
        <GearIcon className="tp-gear" />
      </button>
      <div className="tp-pop" id={popId} role="dialog" aria-label={s.title} hidden>
        <div className="tp-mode">
          <div className="tp-mode__t">
            <b>{s.mode}</b>
            <span data-mode-name="">{modeName(initialMode)}</span>
          </div>
          <ModeToggle initialMode={initialMode} />
        </div>
        <div className="tp-sep" />
        <p className="tp-pop__h" id={titleId}>
          {s.menu}
        </p>
        <div id={menuId} className="tp-themes" role="menu" aria-labelledby={titleId}>
          {FREE_THEMES.map((option) => (
            <Option
              key={option}
              option={option}
              initialTheme={initialTheme}
              initialMode={initialMode}
            />
          ))}
        </div>
        <p className="tp-pop__h" id={premiumTitleId}>
          {s.premium}
        </p>
        <div className="tp-themes" role="menu" aria-labelledby={premiumTitleId}>
          {PREMIUM_THEMES.map((option) => (
            <Option
              key={option}
              option={option}
              initialTheme={initialTheme}
              initialMode={initialMode}
              lockId={lockId}
            />
          ))}
        </div>
        <p className="tp-lock" id={lockId}>
          <span className="tp-lock__icon" aria-hidden="true">
            <LockIcon />
          </span>
          <span>
            {s.premiumLock} <a href={PREMIUM_HREF}>{premiumStrings.seePremium}</a>
          </span>
        </p>
      </div>
    </div>
  )
}
