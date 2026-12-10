'use client'

import { type ComponentType, useEffect, useState } from 'react'

import { accountStrings as s } from './account-strings'

// El hueco del botón de cuenta en la cabecera. Este módulo va en el trozo de JavaScript que
// cargan todas las páginas, así que es mínimo a propósito: ni `next/dynamic` ni `next/link`
// (juntos sumaban unos 4,6 KB y pasaban el presupuesto de 150 KB). Pinta un «Entrar» normal y,
// ya en el navegador, carga el botón de verdad en su propio trozo. Solo se monta con las
// cuentas encendidas; con MEMBERS_ENABLED apagado ese trozo no se pide nunca.
export function AccountSlot() {
  const [Button, setButton] = useState<ComponentType | null>(null)

  // Sincroniza con el servidor de archivos estáticos, fuera de React: pide el trozo del botón
  // una vez al montar y lo pinta cuando llega.
  useEffect(() => {
    let alive = true
    void import('./AccountButton').then((m) => {
      if (alive) setButton(() => m.AccountButton)
    })
    return () => {
      alive = false
    }
  }, [])

  if (Button) return <Button />
  return (
    // Un <a> normal a propósito: `next/link` en este trozo compartido costaba bytes en todas las
    // páginas, y /entrar es dinámica, así que la navegación completa no pierde nada.
    // eslint-disable-next-line @next/next/no-html-link-for-pages
    <a className="acct-in" href="/entrar">
      {s.signIn}
    </a>
  )
}
