import { cookies, headers } from 'next/headers'

import { loadPageNav } from '@/app/(frontend)/site-data'
import { AuthFrame } from '@/components/members/entrar/AuthFrame'
import { SignInForm } from '@/components/members/entrar/SignInForm'
import {
  closedByDeviceLimit,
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
import { freeSessionLimit } from '@/lib/members/session-limit-config'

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
  // Lo que cuenta la URL va primero; si no cuenta nada y la cookie de sesión que quedó en este
  // navegador es de una sesión que cerró el límite de dispositivos, se avisa (LOCK-4).
  const urlNotice = noticeOf(first(params.verificado), first(params.error))
  const notice =
    urlNotice ?? ((await closedByDeviceLimit((await headers()).get('cookie'))) ? 'closed' : null)
  return (
    <AuthFrame art="signIn">
      <SignInForm
        next={next}
        hasNext={hasNext}
        providers={providers}
        notice={notice}
        freeDevices={freeSessionLimit(process.env)}
        beta={isBeta(process.env)}
        privacyHref={privacyHref}
        termsHref={termsHref}
        lastMethod={lastMethod}
      />
    </AuthFrame>
  )
}
