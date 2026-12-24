import type { Metadata } from 'next'

import { loadPageNav } from '@/app/(frontend)/site-data'
import { AuthFrame } from '@/components/members/entrar/AuthFrame'
import { SignUpForm } from '@/components/members/entrar/SignUpForm'
import {
  configuredProviders,
  emailSignUpOpenNow,
  isBeta,
  parseNext,
  turnstileSiteKey,
  type SearchValue,
} from '@/components/members/entrar/entrar-server'
import { entrarStrings as s } from '@/components/members/entrar/entrar-strings'
import { signUpLegalLinks } from '@/components/site/nav'
import { giftOpen } from '@/lib/members/gift'
import { redirectIfSignedIn } from '@/lib/members/require-member'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: s.signUp.title }

export default async function RegistroPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: SearchValue }>
}) {
  const { next, hasNext, raw } = parseNext((await searchParams).next)
  await redirectIfSignedIn(raw)
  const [{ privacyHref, termsHref }, open] = await Promise.all([
    loadPageNav().then(signUpLegalLinks),
    emailSignUpOpenNow(process.env),
  ])
  return (
    <AuthFrame art="signUp">
      <SignUpForm
        next={next}
        hasNext={hasNext}
        providers={configuredProviders(process.env)}
        siteKey={turnstileSiteKey(process.env)}
        beta={isBeta(process.env)}
        privacyHref={privacyHref}
        termsHref={termsHref}
        emailClosed={!open}
        gift={giftOpen(process.env, new Date())}
      />
    </AuthFrame>
  )
}
