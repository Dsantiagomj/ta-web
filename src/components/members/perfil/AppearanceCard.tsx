'use client'

import { useId } from 'react'

import { Card } from '@/components/ui/Card'
import { Emblem } from '@/components/brand/Emblem'
import { PremiumLock } from '@/components/members/premium/PremiumLock'
import { LockIcon } from '@/components/members/row-icons'
import { StaticImg } from '@/components/site/StaticImg'
import { themeNames, themePickerStrings, themeShortNames } from '@/components/theme-picker/strings'
import { useAppearance } from '@/components/theme-picker/use-appearance'
import { PREMIUM_THEMES, isPremiumTheme } from '@/lib/theme/premium-themes'
import { FREE_THEMES, type Mode, type ModePreference, type Theme } from '@/lib/theme/theme'

import { appearanceStrings as s } from './appearance-strings'

const SHOTS: Record<Mode, string> = {
  light: '/img/cuenta/inicio-claro.webp',
  dark: '/img/cuenta/inicio-oscuro.webp',
}

const MODE_OPTIONS = ['light', 'dark', 'system'] as const satisfies readonly ModePreference[]

// En el orden del selector de la cabecera: los gratis y después los de Premium.
const THEME_OPTIONS = [...FREE_THEMES, ...PREMIUM_THEMES] as const satisfies readonly Theme[]

function Shot({ mode }: { mode: Mode }) {
  return <StaticImg src={SHOTS[mode]} width={560} height={350} loading="lazy" />
}

export type AppearanceCardProps = {
  initialMode: ModePreference
  /** El tema que pinta la página: sin Premium, nunca uno de Premium (`resolveTheme`). */
  initialTheme: Theme
  /** Con Premium se escogen Bonta, Brâkmar y Ocre; sin él salen con el candado (ENT-4). */
  premium: boolean
}

/**
 * Apariencia (S7): los temas, cada uno con su merkasako y el emblema de Torrente Arcano, y el modo
 * con una miniatura del inicio en claro, en oscuro y partida en dos para «Sistema». Se guardan en este dispositivo (cookies), igual que en la
 * cabecera. Los temas de Premium se
 * ven siempre, para saber cómo son; sin Premium no se pueden escoger y el candado lo dice.
 */
export function AppearanceCard({ initialMode, initialTheme, premium }: AppearanceCardProps) {
  const id = useId()
  const { mode, theme, shown, pickMode, pickTheme } = useAppearance(
    initialMode,
    initialTheme,
    premium,
  )

  return (
    <Card as="section" className="mb-card mb-acc-card" aria-labelledby={`${id}-h`}>
      <h2 className="mb-h2" id={`${id}-h`}>
        {s.heading}
      </h2>
      <fieldset className="mb-fieldset" aria-describedby={`${id}-theme-hint`}>
        <legend className="mb-label">{s.themeLegend}</legend>
        <div className="mb-themes">
          {THEME_OPTIONS.map((option) => {
            const locked = !premium && isPremiumTheme(option)
            return (
              <label key={option} className={locked ? 'mb-theme mb-theme--locked' : 'mb-theme'}>
                <input
                  type="radio"
                  name={`${id}-theme`}
                  value={option}
                  checked={theme === option}
                  disabled={locked}
                  aria-label={themeNames[option]}
                  aria-describedby={locked ? `${id}-theme-lock` : undefined}
                  onChange={() => pickTheme(option)}
                />
                <span className="mb-theme__room" aria-hidden="true">
                  <StaticImg
                    src={`/img/cuenta/sala-${option}-320.avif`}
                    width={320}
                    height={200}
                    loading="lazy"
                  />
                  <span className="tp-sw" data-theme={option} data-mode={shown}>
                    <Emblem size={20} />
                  </span>
                  {locked && (
                    <span className="mb-theme__lock">
                      <LockIcon />
                    </span>
                  )}
                </span>
                <span className="mb-theme__name" aria-hidden="true">
                  {themeShortNames[option]}
                </span>
              </label>
            )
          })}
        </div>
        {!premium && (
          <div className="mb-theme-lock" id={`${id}-theme-lock`}>
            <PremiumLock>{themePickerStrings.premiumLock}</PremiumLock>
          </div>
        )}
        <p className="mb-field__hint" id={`${id}-theme-hint`}>
          {s.themeHint}
        </p>
      </fieldset>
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
                onChange={() => pickMode(option)}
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
    </Card>
  )
}
