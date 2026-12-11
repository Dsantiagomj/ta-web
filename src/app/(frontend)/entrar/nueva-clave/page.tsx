import type { Metadata } from 'next'

import { AuthFrame } from '@/components/members/entrar/AuthFrame'
import { NewPasswordForm } from '@/components/members/entrar/NewPasswordForm'
import { first, type SearchValue } from '@/components/members/entrar/entrar-server'
import { entrarStrings as s } from '@/components/members/entrar/entrar-strings'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: s.newPassword.title,
  // El token viaja en la URL: ni una referencia ni una vista previa debe llevarlo a otro sitio.
  referrer: 'no-referrer',
}

/**
 * Adonde lleva el enlace del correo de reinicio (`/api/auth/reset-password/<token>`): con
 * `?token=` si sirve y con `?error=INVALID_TOKEN` si no. No redirige a quien ya tiene sesión:
 * quien sigue el enlace desde un navegador abierto también quiere cambiar la clave.
 */
export default async function NuevaClavePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: SearchValue; error?: SearchValue }>
}) {
  const params = await searchParams
  const token = first(params.error) ? undefined : first(params.token)
  return (
    <AuthFrame narrow="reset">
      <NewPasswordForm token={token} />
    </AuthFrame>
  )
}
