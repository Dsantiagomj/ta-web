import Link from 'next/link'

import { accountStrings as s } from './account-strings'

/** El enlace «Entrar» de la cabecera: lo pinta el servidor y lo usa el botón sin sesión. */
export function AccountSignIn() {
  return (
    // Sin prefetch: /entrar y /cuenta son dinámicas y no merece la pena pedirlas por si acaso.
    <Link className="acct-in" href="/entrar" prefetch={false}>
      {s.signIn}
    </Link>
  )
}
