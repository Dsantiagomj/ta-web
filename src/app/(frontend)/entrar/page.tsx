import { membersStrings as s } from '@/components/members/members-strings'
import { redirectIfSignedIn } from '@/lib/members/require-member'

export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ next?: string | string[] }> }

// Marcador: la pantalla de entrar es de C1 y sustituye este archivo entero.
export default async function EntrarPage({ searchParams }: Props) {
  const { next } = await searchParams
  await redirectIfSignedIn(Array.isArray(next) ? next[0] : next)
  return <h1 className="mb-title">{s.entrarTitle}</h1>
}
