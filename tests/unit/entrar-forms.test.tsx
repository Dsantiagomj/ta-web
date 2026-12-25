// @vitest-environment happy-dom
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { SignInForm } from '@/components/members/entrar/SignInForm'
import { SignUpForm } from '@/components/members/entrar/SignUpForm'
import {
  answerWith,
  assign,
  bodyOf,
  check,
  click,
  fetchMock,
  headersOf,
  host,
  json,
  mount,
  q,
  setup,
  submit,
  teardown,
  type,
  urlOf,
} from './helpers/entrar-dom'
import { authStrings } from '@/lib/members/client/auth-strings'
import { entrarStrings } from '@/components/members/entrar/entrar-strings'

// UX-3: el registro y la entrada con `fetch` y el router sustituidos y un Turnstile que
// responde al instante. Cada prueba mira lo que ve y oye quien usa la pantalla: textos, foco,
// `aria-*` y lo que viaja al servidor.
const push = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

beforeEach(() => {
  setup()
  push.mockClear()
})

afterEach(async () => {
  delete window.taTrack
  await teardown()
})

describe('SignInForm', () => {
  const props = {
    next: '/cuenta/perfil',
    hasNext: true,
    providers: ['google', 'discord'] as const,
    notice: null,
    beta: false,
    privacyHref: '/privacidad',
    termsHref: '/terminos' as string | null,
  }

  it('sin escribir nada: no pide nada al servidor, marca los campos y el foco va al primero', async () => {
    answerWith()
    await mount(<SignInForm {...props} />)
    await submit(q<HTMLFormElement>('form'))
    expect(fetchMock).not.toHaveBeenCalled()
    const email = q<HTMLInputElement>('#entrar-email')!
    const password = q<HTMLInputElement>('#entrar-password')!
    expect(email.getAttribute('aria-invalid')).toBe('true')
    expect(password.getAttribute('aria-invalid')).toBe('true')
    const error = host.querySelector(`#${email.getAttribute('aria-describedby')}`)!
    expect(error.getAttribute('role')).toBe('alert')
    expect(error.textContent).toBe('Escribe tu correo.')
    expect(document.activeElement).toBe(email)
  })

  it('los campos llevan su autocomplete y el botón de contraseña dice qué hace', async () => {
    answerWith()
    await mount(<SignInForm {...props} />)
    expect(q('#entrar-email')!.getAttribute('autocomplete')).toBe('email')
    const password = q<HTMLInputElement>('#entrar-password')!
    expect(password.getAttribute('autocomplete')).toBe('current-password')
    const toggle = q('.mb-pass__toggle')!
    expect(toggle.textContent).toBe('Mostrar')
    expect(toggle.getAttribute('aria-controls')).toBe('entrar-password')
    await click(toggle)
    expect(password.type).toBe('text')
    expect(toggle.textContent).toBe('Ocultar')
    expect(toggle.getAttribute('aria-pressed')).toBe('true')
  })

  it('una clave que no vale: un aviso con la frase en negrita, sin decir cuál de las dos falló', async () => {
    answerWith(json({ code: 'INVALID_EMAIL_OR_PASSWORD' }, 401))
    await mount(<SignInForm {...props} />)
    await type(q<HTMLInputElement>('#entrar-email'), ' ana@ejemplo.com ')
    await type(q<HTMLInputElement>('#entrar-password'), 'mala')
    await submit(q<HTMLFormElement>('form'))
    expect(urlOf(0)).toBe('/api/auth/sign-in/email')
    expect(bodyOf(0)).toEqual({ email: 'ana@ejemplo.com', password: 'mala' })
    const alert = q('.mb-alert')!
    expect(alert.getAttribute('role')).toBe('alert')
    expect(alert.querySelector('strong')!.textContent).toBe('No hemos podido entrar.')
    expect(alert.textContent).toContain('El correo o la contraseña no coinciden')
    expect(q<HTMLButtonElement>('button[type=submit]')!.disabled).toBe(false)
    expect(assign).not.toHaveBeenCalled()
  })

  it('en la beta, el rechazo añade que solo entran las personas invitadas', async () => {
    answerWith(json({ code: 'INVALID_EMAIL_OR_PASSWORD' }, 401))
    await mount(<SignInForm {...props} beta />)
    await type(q<HTMLInputElement>('#entrar-email'), 'ana@ejemplo.com')
    await type(q<HTMLInputElement>('#entrar-password'), 'mala')
    await submit(q<HTMLFormElement>('form'))
    expect(q('.mb-alert')!.textContent).toContain('beta cerrada')
  })

  it('mientras espera el botón está deshabilitado y no deja enviar dos veces', async () => {
    let release: (response: Response) => void = () => {}
    answerWith(new Promise<Response>((resolve) => (release = resolve)))
    await mount(<SignInForm {...props} />)
    await type(q<HTMLInputElement>('#entrar-email'), 'ana@ejemplo.com')
    await type(q<HTMLInputElement>('#entrar-password'), 'una-clave-larga-1')
    await submit(q<HTMLFormElement>('form'))
    const button = q<HTMLButtonElement>('button[type=submit]')!
    expect(button.disabled).toBe(true)
    expect(button.textContent).toBe('Entrando…')
    await submit(q<HTMLFormElement>('form'))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await act(async () => release(json({ token: 't' })))
  })

  it('con la clave buena recarga en `next`', async () => {
    answerWith(json({ token: 't' }))
    await mount(<SignInForm {...props} />)
    await type(q<HTMLInputElement>('#entrar-email'), 'ana@ejemplo.com')
    await type(q<HTMLInputElement>('#entrar-password'), 'una-clave-larga-1')
    await submit(q<HTMLFormElement>('form'))
    expect(assign).toHaveBeenCalledWith('/cuenta/perfil')
  })

  it('sin verificar el correo sigue en «Revisa tu correo», que ya dice la dirección', async () => {
    answerWith(json({ code: 'EMAIL_NOT_VERIFIED' }, 403))
    await mount(<SignInForm {...props} />)
    await type(q<HTMLInputElement>('#entrar-email'), 'ana@ejemplo.com')
    await type(q<HTMLInputElement>('#entrar-password'), 'una-clave-larga-1')
    await submit(q<HTMLFormElement>('form'))
    expect(assign).not.toHaveBeenCalled()
    expect(push).toHaveBeenCalledWith('/entrar/revisa-tu-correo?next=%2Fcuenta%2Fperfil')
    expect(sessionStorage.getItem('ta-web:entrar-correo')).toBe('ana@ejemplo.com')
  })

  it('los avisos de la URL: acaba de verificar, enlace roto, beta, Discord con cuenta', async () => {
    answerWith()
    await mount(<SignInForm {...props} notice={null} />)
    expect(q('[role=status]')).toBeNull()
    await mount(<SignInForm {...props} notice="verified" />)
    expect(q('[role=status]')!.textContent).toContain('verificado')
    await mount(<SignInForm {...props} notice="link" />)
    expect(q('.mb-alert')!.textContent).toBe(authStrings.invalidToken)
    await mount(<SignInForm {...props} notice="beta" />)
    expect(q('.mb-alert')!.textContent).toContain(authStrings.betaClosed)
    await mount(<SignInForm {...props} notice="device" />)
    expect(q('.mb-alert')!.textContent).toBe(
      'Desde este navegador ya se han hecho varios registros hace poco, así que no podemos crear otra cuenta. Entra con una de las que ya tienes.',
    )
    await mount(<SignInForm {...props} notice="blocked" />)
    expect(q('.mb-alert')!.textContent).toBe(authStrings.memberBlocked)
    await mount(<SignInForm {...props} notice="linked" />)
    expect(q('.mb-alert')!.textContent).toBe(
      'Ya tienes una cuenta con ese correo. Entra como lo haces siempre y vincula Discord desde tu perfil, en «Cuentas vinculadas».',
    )
    await mount(<SignInForm {...props} notice="noEmail" />)
    expect(q('.mb-alert')!.textContent).toBe(
      'Tu cuenta de Discord no tiene un correo, así que no hemos podido entrar con ella. Añade un correo en Discord y verifícalo, o entra con Google o con tu correo y tu contraseña.',
    )
  })

  it('el aviso de una sesión cerrada por el límite: el número de la configuración y el candado a /premium', async () => {
    answerWith()
    await mount(<SignInForm {...props} notice="closed" freeDevices={2} />)
    const note = q('[role=status]')!
    expect(note.querySelector('strong')!.textContent).toBe('Cerramos tu sesión en este dispositivo')
    expect(note.textContent).toContain(
      'Entraste desde otro, y la cuenta gratis tiene la sesión abierta en 2 a la vez. Lo que marcaste aquí sin guardar sigue en este navegador: entra otra vez para subirlo.',
    )
    const lock = note.querySelector('.mb-lock')!
    expect(lock.textContent).toBe('Con Premium, en todos tus dispositivos. Ver Premium')
    expect(lock.querySelector('a')!.getAttribute('href')).toBe('/premium')
    expect(q('.mb-alert')).toBeNull()

    await mount(<SignInForm {...props} notice="closed" freeDevices={1} />)
    expect(q('[role=status]')!.textContent).toContain(
      'la cuenta gratis tiene la sesión abierta en uno solo a la vez.',
    )
  })

  it('bajo Google y Discord: el aviso de aceptación con los dos enlaces; sin términos, sin enlace', async () => {
    answerWith()
    await mount(<SignInForm {...props} />)
    const note = q('.mb-social-consent')!
    expect(note.textContent).toContain('Al continuar con Google o Discord aceptas los términos')
    expect(note.textContent).toContain('la política de privacidad')
    expect([...note.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual([
      '/terminos',
      '/privacidad',
    ])
    await mount(<SignInForm {...props} termsHref={null} />)
    expect(
      [...q('.mb-social-consent')!.querySelectorAll('a')].map((a) => a.getAttribute('href')),
    ).toEqual(['/privacidad'])
    expect(q('.mb-social-consent')!.textContent).toContain('aceptas los términos y la política')
    await mount(<SignInForm {...props} providers={[]} />)
    expect(q('.mb-social-consent')).toBeNull()
  })

  it('solo dibuja los proveedores que el servidor tiene; Google va a la URL que da Better Auth', async () => {
    answerWith()
    await mount(<SignInForm {...props} providers={['discord']} />)
    expect(host.textContent).not.toContain('Continuar con Google')
    expect(host.textContent).toContain('Continuar con Discord')
    await mount(<SignInForm {...props} providers={[]} />)
    expect(q('.mb-providers')).toBeNull()
    expect(q('.mb-divider')).toBeNull()

    answerWith(json({ url: 'https://accounts.google.com/o/oauth2', redirect: true }))
    await mount(<SignInForm {...props} />)
    const google = [...host.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Google'),
    )
    await click(google!)
    expect(urlOf(0)).toBe('/api/auth/sign-in/social')
    expect(bodyOf(0)).toMatchObject({ provider: 'google', callbackURL: '/cuenta/perfil' })
    expect(assign).toHaveBeenCalledWith('https://accounts.google.com/o/oauth2')
  })

  it('entrar con Google no cuenta como un registro empezado', async () => {
    const taTrack = vi.fn()
    window.taTrack = taTrack
    answerWith(json({ url: 'https://accounts.google.com/o/oauth2', redirect: true }))
    await mount(<SignInForm {...props} />)
    const google = [...host.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Google'),
    )
    await click(google!)
    expect(taTrack).not.toHaveBeenCalled()
  })

  it('marca «Último usado» en el botón con el que se entró la última vez, y solo en ese', async () => {
    answerWith()
    const tagged = () =>
      [...host.querySelectorAll('button')].filter((b) => b.querySelector('.mb-last'))
    await mount(<SignInForm {...props} />)
    expect(q('.mb-last')).toBeNull()

    await mount(<SignInForm {...props} lastMethod="discord" />)
    expect(tagged().map((b) => b.textContent)).toEqual(['Continuar con DiscordÚltimo usado'])

    await mount(<SignInForm {...props} lastMethod="email" />)
    expect(tagged().map((b) => b.textContent)).toEqual(['EntrarÚltimo usado'])
  })

  it('los enlaces a registro y recuperar conservan `next` solo si el visitante lo trajo', async () => {
    answerWith()
    await mount(<SignInForm {...props} />)
    const hrefs = [...host.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(hrefs).toContain('/entrar/restablecer?next=%2Fcuenta%2Fperfil')
    expect(hrefs).toContain('/entrar/registro?next=%2Fcuenta%2Fperfil')
    await mount(<SignInForm {...props} next="/cuenta" hasNext={false} />)
    const bare = [...host.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(bare).toContain('/entrar/restablecer')
    expect(bare).toContain('/entrar/registro')
  })
})

describe('SignUpForm', () => {
  const props = {
    next: '/cuenta',
    hasNext: false,
    providers: [] as const,
    siteKey: '1x00000000000000000000AA',
    beta: false,
    privacyHref: '/politica-de-privacidad',
    termsHref: '/terminos',
  }
  const fill = async (email = 'ana@ejemplo.com', password = 'una-clave-larga-1') => {
    await type(q<HTMLInputElement>('#registro-email'), email)
    await type(q<HTMLInputElement>('#registro-password'), password)
  }

  it('con el registro por correo cerrado no hay formulario y el aviso recomienda los proveedores', async () => {
    await mount(<SignUpForm {...props} providers={['google', 'discord']} emailClosed />)
    expect(host.querySelector('#registro-email')).toBeNull()
    expect(host.querySelector('form')).toBeNull()
    const note = q<HTMLElement>('.mb-note')!
    expect(note.textContent).toBe(
      `${entrarStrings.signUp.closed.useProviders('Google o Discord')} ${entrarStrings.signUp.closed.emailTomorrow}`,
    )
    expect(host.querySelector('.mb-divider')).toBeNull()
    expect(host.textContent).toContain(entrarStrings.google)
  })

  it('cerrado y con un solo proveedor, el aviso nombra solo ese', async () => {
    await mount(<SignUpForm {...props} providers={['discord']} emailClosed />)
    expect(q<HTMLElement>('.mb-note')?.textContent).toContain(
      entrarStrings.signUp.closed.useProviders('Discord'),
    )
  })

  it('cerrado y sin proveedores, el aviso pide volver mañana', async () => {
    await mount(<SignUpForm {...props} emailClosed />)
    expect(q<HTMLElement>('.mb-note')?.textContent).toBe(
      `${entrarStrings.signUp.closed.lead} ${entrarStrings.signUp.closed.tomorrow}`,
    )
  })

  it('si el tope se alcanza durante la visita, el aviso con Google y Discord sustituye al formulario', async () => {
    answerWith(json({ code: 'SIGN_UP_CLOSED' }, 403))
    await mount(<SignUpForm {...props} providers={['google', 'discord']} />)
    await fill()
    await check(q<HTMLInputElement>('#acceptTerms'))
    await submit(q<HTMLFormElement>('form'))
    const note = q<HTMLElement>('.mb-note')!
    expect(note.textContent).toBe(
      'Crea tu cuenta con Google o Discord. Hoy ya no quedan registros con correo y contraseña; mañana vuelven.',
    )
    expect(document.activeElement).toBe(note)
    expect(q('form')).toBeNull()
    expect(host.textContent).toContain('Continuar con Google')
    expect(host.textContent).toContain('Continuar con Discord')
    expect(push).not.toHaveBeenCalled()
  })

  it('con demasiados registros desde la misma conexión, ofrece los proveedores y deja el formulario', async () => {
    answerWith(json({ message: 'Too many requests.' }, 429))
    await mount(<SignUpForm {...props} providers={['google', 'discord']} />)
    await fill()
    await check(q<HTMLInputElement>('#acceptTerms'))
    await submit(q<HTMLFormElement>('form'))
    expect(q('[role="alert"]')?.textContent).toContain(
      entrarStrings.signUp.busy('Google o Discord'),
    )
    expect(q('form')).not.toBeNull()
  })

  it('sin proveedores, ese límite se dice como siempre', async () => {
    answerWith(json({ message: 'Too many requests.' }, 429))
    await mount(<SignUpForm {...props} providers={[]} />)
    await fill()
    await check(q<HTMLInputElement>('#acceptTerms'))
    await submit(q<HTMLFormElement>('form'))
    expect(host.textContent).toContain(authStrings.rateLimited)
  })

  it('cuenta el regalo de Navidad solo mientras está abierto', async () => {
    await mount(<SignUpForm {...props} gift />)
    expect(q<HTMLElement>('.mb-gift')?.textContent).toBe(
      'Regalo de Navidad: tu cuenta trae Premium hasta el 31 de diciembre.',
    )
    await mount(<SignUpForm {...props} />)
    expect(q('.mb-gift')).toBeNull()
  })

  it('cuenta el registro en Umami: signup_start al enviar y signup_done al crearse, sin el correo', async () => {
    const taTrack = vi.fn()
    window.taTrack = taTrack
    answerWith(json({ token: null, user: {} }))
    await mount(<SignUpForm {...props} />)
    await fill()
    await check(q<HTMLInputElement>('#acceptTerms'))
    await submit(q<HTMLFormElement>('form'))
    expect(taTrack.mock.calls).toEqual([
      ['signup_start', { method: 'email' }],
      ['signup_done', { method: 'email' }],
    ])
  })

  it('un registro rechazado o sin rellenar no cuenta como hecho', async () => {
    const taTrack = vi.fn()
    window.taTrack = taTrack
    answerWith()
    await mount(<SignUpForm {...props} />)
    await submit(q<HTMLFormElement>('form'))
    expect(taTrack).not.toHaveBeenCalled()

    answerWith(json({ code: 'USER_ALREADY_EXISTS' }, 422))
    await fill()
    await check(q<HTMLInputElement>('#acceptTerms'))
    await submit(q<HTMLFormElement>('form'))
    expect(taTrack.mock.calls).toEqual([['signup_start', { method: 'email' }]])
  })

  it('Google o Discord en la pantalla de registro cuentan signup_start con el proveedor', async () => {
    const taTrack = vi.fn()
    window.taTrack = taTrack
    answerWith(json({ url: 'https://discord.com/oauth2/authorize', redirect: true }))
    await mount(<SignUpForm {...props} providers={['google', 'discord']} />)
    const discord = [...host.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Discord'),
    )
    await click(discord!)
    expect(taTrack.mock.calls).toEqual([['signup_start', { method: 'discord' }]])
  })

  it('sin marcar la casilla no se registra: el error cuelga de ella y el foco va a ella', async () => {
    answerWith()
    await mount(<SignUpForm {...props} />)
    await fill()
    await submit(q<HTMLFormElement>('form'))
    expect(fetchMock).not.toHaveBeenCalled()
    const box = q<HTMLInputElement>('#acceptTerms')!
    expect(box.getAttribute('aria-invalid')).toBe('true')
    expect(host.querySelector(`#${box.getAttribute('aria-describedby')}`)!.textContent).toBe(
      'Marca la casilla para crear tu cuenta.',
    )
    expect(document.activeElement).toBe(box)
  })

  it('el registro también avisa bajo Google y Discord', async () => {
    answerWith()
    await mount(<SignUpForm {...props} providers={['google', 'discord']} />)
    expect(q('.mb-social-consent')!.textContent).toContain('Al continuar con Google o Discord')
  })

  it('una clave corta dice qué hacer y la regla muestra lo que falta hasta cumplirla', async () => {
    answerWith()
    await mount(<SignUpForm {...props} />)
    const rule = q('.mb-rule')!
    expect(rule.className).not.toContain('mb-rule--met')
    expect(rule.querySelector('.sr-only')!.textContent).toBe(' (te faltan)')
    await fill('ana@ejemplo.com', 'corta')
    await check(q<HTMLInputElement>('#acceptTerms'))
    await submit(q<HTMLFormElement>('form'))
    expect(fetchMock).not.toHaveBeenCalled()
    expect(q('#registro-password-error')!.textContent).toBe('Usa al menos 10 caracteres.')
    expect(q('#registro-password')!.getAttribute('autocomplete')).toBe('new-password')
    await type(q<HTMLInputElement>('#registro-password'), 'una-clave-larga-1')
    expect(q('.mb-rule')!.className).toContain('mb-rule--met')
    expect(q('.mb-rule .sr-only')).toBeNull()
  })

  it('manda acceptTerms true, el token de Turnstile y el retorno de la verificación; sigue en «Revisa tu correo»', async () => {
    answerWith(json({ token: null, user: {} }))
    await mount(<SignUpForm {...props} next="/cuenta/perfil" hasNext />)
    await fill(' ana@ejemplo.com ')
    await check(q<HTMLInputElement>('#acceptTerms'))
    await submit(q<HTMLFormElement>('form'))
    expect(urlOf(0)).toBe('/api/auth/sign-up/email')
    expect(bodyOf(0)).toEqual({
      email: 'ana@ejemplo.com',
      password: 'una-clave-larga-1',
      name: 'Miembro',
      acceptTerms: true,
      callbackURL: '/entrar?verificado=1&next=%2Fcuenta%2Fperfil',
    })
    expect(headersOf(0)).toMatchObject({ 'x-captcha-response': 'token-turnstile' })
    expect(push).toHaveBeenCalledWith('/entrar/revisa-tu-correo?next=%2Fcuenta%2Fperfil')
    expect(sessionStorage.getItem('ta-web:entrar-correo')).toBe('ana@ejemplo.com')
  })

  it('sin clave de Turnstile (desarrollo) no hay widget y la petición va sin cabecera', async () => {
    answerWith(json({ token: null }))
    await mount(<SignUpForm {...props} siteKey={undefined} />)
    expect(q('.mb-turnstile')).toBeNull()
    await fill()
    await check(q<HTMLInputElement>('#acceptTerms'))
    await submit(q<HTMLFormElement>('form'))
    expect(headersOf(0)).not.toHaveProperty('x-captcha-response')
  })

  it('si Turnstile no puede dar un token no se pide nada y se dice', async () => {
    ;(window as unknown as { turnstile: { render: unknown } }).turnstile.render = (
      _el: HTMLElement,
      options: { 'error-callback': () => void },
    ) => {
      options['error-callback']()
      return 'widget-2'
    }
    answerWith()
    await mount(<SignUpForm {...props} />)
    await fill()
    await check(q<HTMLInputElement>('#acceptTerms'))
    await submit(q<HTMLFormElement>('form'))
    expect(fetchMock).not.toHaveBeenCalled()
    expect(q('.mb-alert')!.textContent).toBe(authStrings.captchaFailed)
    expect(q<HTMLButtonElement>('button[type=submit]')!.disabled).toBe(false)
  })

  it('un rechazo del servidor se dice con sus palabras y el botón vuelve', async () => {
    answerWith(json({ code: 'PASSWORD_COMPROMISED' }, 400))
    await mount(<SignUpForm {...props} />)
    await fill()
    await check(q<HTMLInputElement>('#acceptTerms'))
    await submit(q<HTMLFormElement>('form'))
    expect(q('.mb-alert')!.textContent).toContain('filtraciones de datos')
    expect(q<HTMLButtonElement>('button[type=submit]')!.disabled).toBe(false)
    expect(push).not.toHaveBeenCalled()
  })

  it('la casilla enlaza los términos y la privacidad en otra pestaña y en la beta avisa de la lista', async () => {
    answerWith()
    await mount(<SignUpForm {...props} beta />)
    const links = [...host.querySelectorAll<HTMLAnchorElement>('.mb-check a')]
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/terminos',
      '/politica-de-privacidad',
    ])
    expect(links.every((a) => a.target === '_blank')).toBe(true)
    expect(q('[role=status]')!.textContent).toContain('beta cerrada')
  })
})
