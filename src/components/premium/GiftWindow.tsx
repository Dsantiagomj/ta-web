'use client'

import { type ReactNode, useEffect, useState } from 'react'

/**
 * Las tarjetas de /premium mientras dura el regalo de Navidad. El CSS enseña una (premium-page.css)
 * y, pasado el fin, la de siempre: la página se guarda en caché y puede llegar una copia de antes.
 */
export function GiftWindow({ endsAt, children }: { endsAt: string; children: ReactNode }) {
  const [over, setOver] = useState(false)

  // Sincroniza con el reloj del navegador: al montar y, con la página abierta, en el instante del fin.
  useEffect(() => {
    const left = Date.parse(endsAt) - Date.now()
    const timer = window.setTimeout(() => setOver(Date.now() >= Date.parse(endsAt)), left)
    return () => window.clearTimeout(timer)
  }, [endsAt])

  return (
    <div className="pr__now" data-over={over || undefined}>
      {children}
    </div>
  )
}
