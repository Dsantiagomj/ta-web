import type { ReactNode } from 'react'

import { DIALOG_EXIT_MS } from '@/components/ui/wire-dialog'
import { forgetAccountTraces } from '@/lib/progress-sync/account-traces'
import type { SignOutChoice } from '@/lib/progress-sync/signout'

// El que aún está saliendo: si se vuelve a preguntar antes, no quita el nuevo.
let leaving: ReturnType<typeof setTimeout> | undefined

/**
 * Con progreso que se dejó fuera de la cuenta, pregunta antes de borrarlo (`beforeSignOut`): el
 * diálogo se carga solo entonces y lo pinta quien llama, con `show`. Si no carga, no se borra nada.
 */
function askSignOut(show: (node: ReactNode) => void): Promise<SignOutChoice> {
  return import('./ImportDialog').then(
    (m) =>
      new Promise<SignOutChoice>((resolve) => {
        clearTimeout(leaving)
        const choose = (choice: SignOutChoice) => {
          show(<m.SignOutDialog open={false} onChoose={choose} />)
          leaving = setTimeout(() => show(null), DIALOG_EXIT_MS)
          resolve(choice)
        }
        show(<m.SignOutDialog onChoose={choose} />)
      }),
    () => 'cancel' as const,
  )
}

/**
 * Lo que hace falta antes de salir, en la cabecera y en «Cerrar sesión en todos»: enviar el
 * progreso y borrar lo que la cuenta deja en este navegador (PROG-7, `beforeSignOut`). `false` si
 * no se pudo enviar y 'cancelled' si el miembro lo deja: no se sale. Si ese código no carga se
 * sale igual, sin los rastros de la cuenta.
 */
export function prepareSignOut(show: (node: ReactNode) => void): Promise<boolean | 'cancelled'> {
  return import('@/lib/progress-sync/signout').then(
    (m) => m.beforeSignOut({ ask: () => askSignOut(show) }),
    () => forgetAccountTraces().then(() => true),
  )
}
