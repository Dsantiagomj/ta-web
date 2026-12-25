import { cookies } from 'next/headers'

import { accountTabMetadata } from '@/components/members/account-tab-metadata'
import { AppearanceCard } from '@/components/members/perfil/AppearanceCard'
import { PerfilIsland } from '@/components/members/perfil/PerfilIsland'
import { PROVIDERS, linkReturnError } from '@/components/members/perfil/perfil-rules'
import { hasCharacter } from '@/lib/members/client/character'
import { memberSocialProviders } from '@/lib/members/social'
import { requireMember } from '@/lib/members/require-member'
import { MODE_COOKIE, THEME_COOKIE, resolveModePreference, resolveTheme } from '@/lib/theme/theme'

export const dynamic = 'force-dynamic'

export const metadata = accountTabMetadata('/cuenta/perfil')

// UX-3, Perfil. El servidor pide la cuenta y qué proveedores existen; el resto (editar, vincular)
// es una isla que habla con /api/auth/*.
export default async function PerfilPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>
}) {
  const account = await requireMember('/cuenta/perfil')
  const { error } = await searchParams
  const configured = Object.keys(memberSocialProviders(process.env))
  // El modo y el tema guardados en este dispositivo: los que pinta la página. Un tema de Premium
  // solo vale con Premium (ENT-4); sin él, la tarjeta parte de Amakna y lo muestra con candado.
  const jar = await cookies()
  const appearance = (
    <AppearanceCard
      initialMode={resolveModePreference(jar.get(MODE_COOKIE)?.value)}
      initialTheme={resolveTheme(jar.get(THEME_COOKIE)?.value, { premium: account.premium })}
      premium={account.premium}
    />
  )
  return (
    <PerfilIsland
      name={account.name}
      email={account.email}
      avatar={account.avatar}
      avatarUploaded={account.avatarUploaded}
      hasCharacter={hasCharacter(account.profiles)}
      appearance={appearance}
      providers={PROVIDERS.map((p) => p.id).filter((id) => configured.includes(id))}
      linkError={linkReturnError(Array.isArray(error) ? error[0] : error)}
    />
  )
}
