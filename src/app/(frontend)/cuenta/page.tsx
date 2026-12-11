import { requireMember } from '@/lib/members/require-member'

export const dynamic = 'force-dynamic'

// Marcador: Perfil es de C2 y sustituye este archivo entero.
export default async function CuentaPage() {
  await requireMember('/cuenta')
  return null
}
