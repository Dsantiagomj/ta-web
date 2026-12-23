import type { ReactNode } from 'react'

import type { SignOutChoice } from '@/lib/progress-sync/signout'

/**
 * Con progreso que se dejó fuera de la cuenta, pregunta antes de borrarlo (`beforeSignOut`): el
 * diálogo se carga solo entonces y lo pinta quien llama, con `show`. Si no carga, no se borra nada.
 */
export function askSignOut(show: (node: ReactNode) => void): Promise<SignOutChoice> {
  return import('./ImportDialog').then(
    (m) =>
      new Promise<SignOutChoice>((resolve) =>
        show(
          <m.SignOutDialog
            onChoose={(choice) => {
              show(null)
              resolve(choice)
            }}
          />,
        ),
      ),
    () => 'cancel' as const,
  )
}
