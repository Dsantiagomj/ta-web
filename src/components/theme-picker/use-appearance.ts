'use client'

import { useEffect, useState } from 'react'

import { applyModePreference, currentModePreference } from '@/lib/theme/mode-system'
import {
  type Mode,
  type ModePreference,
  type Theme,
  resolveMode,
  resolveTheme,
} from '@/lib/theme/theme'
import { changeTheme } from '@/lib/theme/theme-client'

// El modo («Sistema» incluido) y el tema escogidos, para las dos Apariencias con sesión: la
// tarjeta de Perfil y el menú de la cuenta de la cabecera. Aplica y guarda como el engranaje
// (las mismas cookies) y sigue al <html> si otro sitio los cambia.

/** Lo que pinta la página ahora mismo: el punto de partida del menú de la cuenta. */
export function pageAppearance(): { mode: ModePreference; theme: Theme } {
  const theme = document.documentElement.getAttribute('data-theme')
  return {
    mode: currentModePreference(),
    theme: resolveTheme(theme, { premium: true }),
  }
}

export function useAppearance(
  initialMode: ModePreference,
  initialTheme: Theme,
  /** Sin Premium, un tema de Premium en el <html> (una pista vieja o falsa) se lee como Amakna. */
  premium: boolean,
) {
  const [mode, setMode] = useState<ModePreference>(initialMode)
  const [theme, setTheme] = useState<Theme>(initialTheme)
  // El modo que se ve (con «Sistema», el del dispositivo), para pintar las muestras de tema.
  const [shown, setShown] = useState<Mode>(initialMode === 'system' ? 'dark' : initialMode)

  // Sincroniza con el <html>, el estado externo: otro control también cambia el modo y el tema,
  // y con «Sistema» el dispositivo cambia data-mode.
  useEffect(() => {
    const root = document.documentElement
    const read = () => {
      setMode(currentModePreference())
      setShown(resolveMode(root.getAttribute('data-mode')))
      const current = root.getAttribute('data-theme')
      setTheme(resolveTheme(current, { premium }))
    }
    read()
    const observer = new MutationObserver(read)
    observer.observe(root, {
      attributes: true,
      attributeFilter: ['data-mode', 'data-mode-pref', 'data-theme'],
    })
    return () => observer.disconnect()
  }, [premium])

  return {
    mode,
    theme,
    shown,
    pickMode(option: ModePreference) {
      applyModePreference(option)
      setMode(option)
    },
    pickTheme(option: Theme) {
      changeTheme(option)
      setTheme(option)
    },
  }
}
