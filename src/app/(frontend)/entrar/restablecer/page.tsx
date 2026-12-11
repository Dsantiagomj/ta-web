import type { Metadata } from 'next'

import { AuthFrame } from '@/components/members/entrar/AuthFrame'
import { ResetRequestForm } from '@/components/members/entrar/ResetRequestForm'
import {
  parseNext,
  turnstileSiteKey,
  type SearchValue,
} from '@/components/members/entrar/entrar-server'
import { entrarStrings as s } from '@/components/members/entrar/entrar-strings'
import { redirectIfSignedIn } from '@/lib/members/require-member'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: s.reset.title }

export default async function RestablecerPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: SearchValue }>
}) {
  const { next, hasNext, raw } = parseNext((await searchParams).next)
  await redirectIfSignedIn(raw)
  return (
    <AuthFrame narrow="reset">
      <ResetRequestForm siteKey={turnstileSiteKey(process.env)} next={next} hasNext={hasNext} />
    </AuthFrame>
  )
}
