'use client'

import { useEffect, useId, useState } from 'react'

import { Emblem } from '@/components/brand/Emblem'
import { StaticImg } from '@/components/site/StaticImg'
import { themeNames, themeShortNames } from '@/components/theme-picker/strings'
import { applyModePreference, currentModePreference } from '@/lib/theme/mode-system'
import {
  FREE_THEMES,
  type FreeTheme,
  type Mode,
  type ModePreference,
  isFreeTheme,
  resolveMode,
} from '@/lib/theme/theme'
import { changeTheme } from '@/lib/theme/theme-client'

import { appearanceStrings as s } from './appearance-strings'

const SHOTS: Record<Mode, string> = {
  light: '/img/cuenta/inicio-claro.webp',
  dark: '/img/cuenta/inicio-oscuro.webp',
}

const MODE_OPTIONS = ['light', 'dark', 'system'] as const satisfies readonly ModePreference[]

function Shot({ mode }: { mode: Mode }) {
  return <StaticImg src={SHOTS[mode]} width={560} height={350} loading="lazy" />
}

export type AppearanceCardProps = {
  initialMode: ModePreference
  initialTheme: FreeTheme
}

/**
 * Apariencia (S7): el modo con una miniatura del inicio en claro, en oscuro y partida en dos
 * para «Sistema», y los temas con el emblema de Torrente Arcano, como en «Apariencia» de la
 * cabecera. Se guardan en este dispositivo (cookies), igual que allí.
 */
export function AppearanceCard({ initialMode, initialTheme }: AppearanceCardProps) {
  const id = useId()
  const [mode, setMode] = useState<ModePreference>(initialMode)
  const [theme, setTheme] = useState<FreeTheme>(initialTheme)
  // El modo que se ve ahora (con «Sistema», el del dispositivo), para pintar las muestras.
  const [shown, setShown] = useState<Mode>(initialMode === 'system' ? 'dark' : initialMode)

  // Sincroniza con el <html>, el estado externo: la cabecera también cambia el modo y el tema, y
  // con «Sistema» el dispositivo cambia data-mode.
  useEffect(() => {
    const root = document.documentElement
    const read = () => {
      setMode(currentModePreference())
      setShown(resolveMode(root.getAttribute('data-mode')))
      const current = root.getAttribute('data-theme')
      if (isFreeTheme(current)) setTheme(current)
    }
    read()
    const observer = new MutationObserver(read)
    observer.observe(root, {
      attributes: true,
      attributeFilter: ['data-mode', 'data-mode-pref', 'data-theme'],
    })
    return () => observer.disconnect()
  }, [])

  return (
    <section className="mb-card mb-acc-card" aria-labelledby={`${id}-h`}>
      <h2 className="mb-h2" id={`${id}-h`}>
        {s.heading}
      </h2>
      <fieldset className="mb-fieldset" aria-describedby={`${id}-mode-hint`}>
        <legend className="mb-label">{s.modeLegend}</legend>
        <div className="mb-modes">
          {MODE_OPTIONS.map((option) => (
            <label key={option} className="mb-mode">
              <input
                type="radio"
                name={`${id}-mode`}
                value={option}
                checked={mode === option}
                onChange={() => {
                  applyModePreference(option)
                  setMode(option)
                }}
              />
              <span
                className={
                  option === 'system' ? 'mb-mode__shot mb-mode__shot--split' : 'mb-mode__shot'
                }
                aria-hidden="true"
              >
                {option === 'system' ? (
                  <>
                    <Shot mode="light" />
                    <Shot mode="dark" />
                  </>
                ) : (
                  <Shot mode={option} />
                )}
              </span>
              {s.modes[option]}
            </label>
          ))}
        </div>
        <p className="mb-field__hint" id={`${id}-mode-hint`}>
          {s.modeHint}
        </p>
      </fieldset>
      <fieldset className="mb-fieldset" aria-describedby={`${id}-theme-hint`}>
        <legend className="mb-label">{s.themeLegend}</legend>
        <div className="mb-themes">
          {FREE_THEMES.map((option) => (
            <label key={option} className="mb-theme">
              <input
                type="radio"
                name={`${id}-theme`}
                value={option}
                checked={theme === option}
                aria-label={themeNames[option]}
                onChange={() => {
                  changeTheme(option)
                  setTheme(option)
                }}
              />
              <span className="tp-sw" data-theme={option} data-mode={shown} aria-hidden="true">
                <Emblem size={20} />
              </span>
              <span className="mb-theme__name" aria-hidden="true">
                {themeShortNames[option]}
              </span>
            </label>
          ))}
        </div>
        <p className="mb-field__hint" id={`${id}-theme-hint`}>
          {s.themeHint}
        </p>
      </fieldset>
    </section>
  )
}
