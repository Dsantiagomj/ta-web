import { cookies } from 'next/headers'

import { loadPageNav } from '@/app/(frontend)/site-data'
import { AuthFrame } from '@/components/members/entrar/AuthFrame'
import { SignInForm, type SignInNotice } from '@/components/members/entrar/SignInForm'
import {
  configuredProviders,
  first,
  isBeta,
  lastMethodOf,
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

/** Lo que la URL cuenta al llegar: de dónde viene el visitante o qué pasó con un enlace. */
function noticeOf(
  hasNext: boolean,
  verified: string | undefined,
  error: string | undefined,
): SignInNotice {
  if (error) {
    if (error === 'BETA_CLOSED') return 'beta'
    // Los de verificación caducada o usada; cualquier otro es de un proveedor (Google, Discord).
    return error === 'INVALID_TOKEN' || error === 'TOKEN_EXPIRED' ? 'link' : 'provider'
  }
  if (verified) return 'verified'
  return hasNext ? 'protected' : null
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
