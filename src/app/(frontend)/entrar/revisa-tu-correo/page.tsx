import type { Metadata } from 'next'

import { AuthFrame } from '@/components/members/entrar/AuthFrame'
import { CheckEmail } from '@/components/members/entrar/CheckEmail'
import {
  isBeta,
  parseNext,
  turnstileSiteKey,
  type SearchValue,
} from '@/components/members/entrar/entrar-server'
import { entrarStrings as s } from '@/components/members/entrar/entrar-strings'
import { redirectIfSignedIn } from '@/lib/members/require-member'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: s.checkEmail.title }

export default async function RevisaTuCorreoPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: SearchValue }>
}) {
  const { next, hasNext, raw } = parseNext((await searchParams).next)
  await redirectIfSignedIn(raw)
  return (
    <AuthFrame narrow="check">
      <CheckEmail
        next={next}
        hasNext={hasNext}
        siteKey={turnstileSiteKey(process.env)}
        beta={isBeta(process.env)}
      />
    </AuthFrame>
  )
}
