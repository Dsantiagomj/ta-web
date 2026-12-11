import { cookies } from 'next/headers'

import { loadPageNav } from '@/app/(frontend)/site-data'
import { AuthFrame } from '@/components/members/entrar/AuthFrame'
import { SignInForm } from '@/components/members/entrar/SignInForm'
import {
  configuredProviders,
  first,
  isBeta,
  lastMethodOf,
  noticeOf,
  parseNext,
  type SearchValue,
} from '@/components/members/entrar/entrar-server'
import { signUpLegalLinks } from '@/components/site/nav'
import { LAST_METHOD_COOKIE } from '@/lib/members/auth'
import { redirectIfSignedIn } from '@/lib/members/require-member'

export const dynamic = 'force-dynamic'

type Props = {
  searchParams: Promise<{ next?: SearchValue; verificado?: SearchValue; error?: SearchValue }>
}

export default async function EntrarPage({ searchParams }: Props) {
  const params = await searchParams
  const { next, hasNext, raw } = parseNext(params.next)
  await redirectIfSignedIn(raw)
  const { privacyHref, termsHref } = signUpLegalLinks(await loadPageNav())
  const providers = configuredProviders(process.env)
  // «Último usado»: lo decide el servidor, así la etiqueta sale en el primer pintado.
  const lastMethod = lastMethodOf((await cookies()).get(LAST_METHOD_COOKIE)?.value, providers)
  return (
    <AuthFrame art="signIn">
      <SignInForm
        next={next}
        hasNext={hasNext}
        providers={providers}
        notice={noticeOf(hasNext, first(params.verificado), first(params.error))}
        beta={isBeta(process.env)}
        privacyHref={privacyHref}
        termsHref={termsHref}
        lastMethod={lastMethod}
      />
    </AuthFrame>
  )
}
