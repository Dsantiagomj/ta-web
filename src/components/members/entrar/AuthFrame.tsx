import type { ReactNode } from 'react'

import { EntrarArt } from './EntrarArt'

type Props = { children: ReactNode } & (
  | { art: 'signIn' | 'signUp'; narrow?: never }
  // Sin arte: la columna sola, más ancha, como «Revisa tu correo» y la recuperación.
  | { art?: undefined; narrow: 'check' | 'reset' }
)

/**
 * El marco de cada pantalla de /entrar (DESIGN.md, «Sign-in and sign-up»): la columna del
 * formulario y, desde 64rem, la del arte a su lado. Las pantallas de un solo paso no llevan arte.
 */
export function AuthFrame({ art, narrow, children }: Props) {
  if (!art) {
    return (
      <main id="contenido" className={`mb-auth mb-auth--single mb-auth--${narrow}`}>
        <div className="mb-auth__col">{children}</div>
      </main>
    )
  }
  return (
    <main id="contenido" className="mb-auth">
      <div className="mb-auth__col">{children}</div>
      <EntrarArt variant={art} />
    </main>
  )
}
