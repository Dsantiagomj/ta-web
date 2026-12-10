'use client'

import dynamic from 'next/dynamic'

import { AccountSignIn } from './AccountSignIn'

// El botón de cuenta va en su propio trozo de JavaScript: la cabecera de todas las páginas solo
// lo pide cuando las cuentas están encendidas, así que con MEMBERS_ENABLED apagado las guías no
// cargan ni un byte más (presupuesto de 150 KB). Mientras llega, se ve el mismo «Entrar».
const AccountButton = dynamic(() => import('./AccountButton').then((m) => m.AccountButton), {
  loading: () => <AccountSignIn />,
})

export function AccountSlot() {
  return <AccountButton />
}
