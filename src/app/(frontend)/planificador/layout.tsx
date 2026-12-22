import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import { membersEnabled } from '@/lib/members/flags'

// Con las cuentas apagadas, /planificador responde 404 antes de que salga nada. La página lo
// comprueba también, pero va dentro del esqueleto (loading.tsx), que ya empezó la respuesta con
// un 200: un 404 desde ahí no cambiaría el código.
export default function PlanificadorLayout({ children }: { children: ReactNode }) {
  if (!membersEnabled(process.env)) notFound()
  return children
}
