import { Emblem } from '@/components/brand/Emblem'
import { ModeToggle } from '@/components/mode-toggle/ModeToggle'
import { modeEggs } from '@/components/mode-toggle/strings'
import { GearIcon } from '@/components/site/icons'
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

export const THEME_MENU_ID = 'tema-menu'
const POP_ID = 'apariencia'
const THEME_TITLE_ID = 'tema-titulo'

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
            <span data-mode-name="">{modeName(initialMode, modeEggs[initialMode].name)}</span>
          </div>
          <ModeToggle initialMode={initialMode} />
        </div>
        <div className="tp-sep" />
        <p className="tp-pop__h" id={titleId}>
          {s.menu}
        </p>
        <div id={menuId} className="tp-themes" role="menu" aria-labelledby={titleId}>
          {FREE_THEMES.map((option) => (
            <button
              key={option}
              type="button"
              role="menuitemradio"
              aria-checked={option === initialTheme}
              aria-label={themeNames[option]}
              tabIndex={option === initialTheme ? 0 : -1}
              className="tp-opt"
              data-set-theme={option}
            >
              <span
                className="tp-sw"
                data-theme={option}
                data-mode={initialMode}
                aria-hidden="true"
              >
                <Emblem size={20} />
              </span>
              <span className="tp-name" aria-hidden="true">
                {themeShortNames[option]}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
