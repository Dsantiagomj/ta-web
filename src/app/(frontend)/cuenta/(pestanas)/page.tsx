import { cookies } from 'next/headers'

import { AppearanceCard } from '@/components/members/perfil/AppearanceCard'
import { PerfilIsland } from '@/components/members/perfil/PerfilIsland'
import { PROVIDERS, linkReturnError } from '@/components/members/perfil/perfil-rules'
import { hasCharacter } from '@/lib/members/client/character'
import { memberSocialProviders } from '@/lib/members/social'
import { requireMember } from '@/lib/members/require-member'
import {
  DEFAULT_THEME,
  MODE_COOKIE,
  THEME_COOKIE,
  isFreeTheme,
  resolveModePreference,
} from '@/lib/theme/theme'

export const dynamic = 'force-dynamic'

// UX-3, Perfil. El servidor pide la cuenta y qué proveedores existen; el resto (editar, vincular)
// es una isla que habla con /api/auth/*.
export default async function CuentaPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>
}) {
  const account = await requireMember('/cuenta')
  const { error } = await searchParams
  const configured = Object.keys(memberSocialProviders(process.env))
  // El modo y el tema guardados en este dispositivo: los mismos que pinta el script del <head>.
  const jar = await cookies()
  const savedTheme = jar.get(THEME_COOKIE)?.value
  const appearance = (
    <AppearanceCard
      initialMode={resolveModePreference(jar.get(MODE_COOKIE)?.value)}
      initialTheme={isFreeTheme(savedTheme) ? savedTheme : DEFAULT_THEME}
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
