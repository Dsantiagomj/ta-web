// @vitest-environment happy-dom
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthFrame } from '@/components/members/entrar/AuthFrame'
import { CheckEmail } from '@/components/members/entrar/CheckEmail'
import { NewPasswordForm } from '@/components/members/entrar/NewPasswordForm'
import { ResetRequestForm } from '@/components/members/entrar/ResetRequestForm'
import { SignInForm, type SignInNotice } from '@/components/members/entrar/SignInForm'
import { SignUpForm } from '@/components/members/entrar/SignUpForm'
import { entrarStrings } from '@/components/members/entrar/entrar-strings'
import {
  answerWith,
  check,
  click,
  json,
  mount,
  q,
  setup,
  submit,
  teardown,
  type,
} from './helpers/entrar-dom'

// El marco de /entrar: la escena con quien espera en cada pantalla y cómo responde al formulario.
const at = vi.hoisted(() => ({ path: '/entrar', query: '' }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => at.path,
  useSearchParams: () => new URLSearchParams(at.query),
}))

const v = entrarStrings.scene
const legal = { privacyHref: '/privacidad', termsHref: null }
const signIn = (notice: SignInNotice = null) => (
  <AuthFrame>
    <SignInForm
      next="/cuenta"
      hasNext={false}
      providers={[]}
      notice={notice}
      beta={false}
      {...legal}
    />
  </AuthFrame>
)
const signUp = (
  <AuthFrame>
    <SignUpForm
      next="/cuenta"
      hasNext={false}
      providers={[]}
      siteKey={undefined}
      beta={false}
      {...legal}
    />
  </AuthFrame>
)
const go = (path: string, query = '') => Object.assign(at, { path, query })
const says = () => q('.en-voice')?.textContent
const scene = () => q('.en-scene:last-of-type')!
const focus = (selector: string) => act(async () => q<HTMLElement>(selector)!.focus())

beforeEach(() => {
  setup()
  go('/entrar')
})
afterEach(teardown)

describe('el marco de /entrar', () => {
  it.each(['/entrar', '/entrar/registro', '/entrar/revisa-tu-correo', '/entrar/restablecer'])(
    'en %s la escena no pone el nombre del sitio: su único texto es lo que dice el personaje',
    async (path) => {
      go(path)
      await mount(signIn())
      expect(says()).toBeTruthy()
      expect(q('.mb-auth__scene')?.textContent).toBe(says())
    },
  )

  it('al pasar de pantalla sube la página, para que la escena nueva se vea entera', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    await mount(signIn())
    expect(scrollTo).not.toHaveBeenCalled()
    go('/entrar/registro')
    await mount(signUp)
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0, behavior: 'instant' })
    scrollTo.mockRestore()
  })

  it('la escena es decorativa y el formulario queda en el main', async () => {
    await mount(signIn())
    expect(q('main#contenido form')).not.toBeNull()
    expect(q('.mb-auth__scene')!.getAttribute('aria-hidden')).toBe('true')
    expect(q('.mb-auth__scene')!.querySelector('a, button, input, [tabindex]')).toBeNull()
    expect([...q('.mb-auth__scene')!.querySelectorAll('img')].every((i) => i.alt === '')).toBe(true)
  })

  it('el guardia pregunta por el destino de la lista y nunca enseña texto de la URL', async () => {
    await mount(signIn())
    expect(says()).toBe(v.gate)
    go('/entrar', 'next=%2Ftablero')
    await mount(signIn())
    expect(says()).toBe(v.gateFor.tablero)
    go('/entrar', 'next=%2Fotra-cosa')
    await mount(signIn())
    expect(says()).toBe(v.gate)
  })

  it('no mira la contraseña; si se enseña, avisa', async () => {
    await mount(signIn())
    await focus('#entrar-password')
    expect(q('.en-scene--away')).not.toBeNull()
    expect(says()).toBe(v.notLooking)
    await click(q('.mb-pass__toggle'))
    expect(q('.en-scene--away')).toBeNull()
    expect(says()).toBe(v.shown)
    await click(q('.mb-pass__toggle'))
    expect(q('.en-scene--away')).not.toBeNull()
    await focus('#entrar-email')
    expect(q('.en-scene--away')).toBeNull()
    expect(says()).toBe(v.gate)
  })

  it('sin los datos o con otros que no son, lo dice; con los buenos, deja pasar', async () => {
    answerWith(
      json({ code: 'INVALID_EMAIL_OR_PASSWORD' }, 401),
      json({ code: 'NOSE' }, 500),
      json({}),
    )
    await mount(signIn())
    await submit(q<HTMLFormElement>('form'))
    expect(says()).toBe(v.missing)
    expect(q('.en-scene--no')).not.toBeNull()
    await type(q('#entrar-email'), 'ana@ejemplo.com')
    await type(q('#entrar-password'), 'la-que-sea')
    expect(says()).toBe(v.gate)
    await submit(q<HTMLFormElement>('form'))
    expect(says()).toBe(v.wrong)
    await submit(q<HTMLFormElement>('form'))
    expect(says()).toBe(v.failed)
    expect(q('.en-scene--pass')).toBeNull()
    await submit(q<HTMLFormElement>('form'))
    expect(q('.en-scene--pass')).not.toBeNull()
    expect(q('.en-arrival--on')!.textContent).toBe(v.arrive.tavern)
  })

  it('al entrar para jugar se llega a la Feria, que se pide al ir a escribir la contraseña', async () => {
    go('/entrar', 'next=%2Fjuegos')
    await mount(signIn())
    expect(q('.en-scene--fair')).toBeNull()
    await focus('#entrar-password')
    expect(q('.en-scene--fair.en-arrival')).not.toBeNull()
  })

  it('cada aviso con el que se llega tiene su frase', async () => {
    await mount(signIn('verified'))
    expect(says()).toBe(v.verified)
    await mount(signIn('closed'))
    expect(says()).toBe(v.otherDoor)
    await mount(signIn('provider'))
    expect(says()).toBe(v.noProvider)
  })

  it('en el registro, cada dato bien puesto enciende un cierre de la puerta', async () => {
    go('/entrar/registro')
    await mount(signUp)
    expect(scene().className).toContain('en-scene--temple')
    const lit = () => document.querySelectorAll('.en-light--on').length
    expect(lit()).toBe(0)
    await type(q('#registro-email'), 'ana@ejemplo.com')
    expect(lit()).toBe(1)
    await type(q('#registro-password'), 'una-clave-larga-1')
    expect(lit()).toBe(2)
    expect(q('.en-door--on')).toBeNull()
    await check(q('#acceptTerms'))
    expect(lit()).toBe(3)
    expect(q('.en-door--on')).not.toBeNull()
    await type(q('#registro-email'), 'ana@')
    expect(lit()).toBe(2)
  })

  it('al pasar de pantalla el sitio nuevo tapa al de antes, que se va cuando acaba', async () => {
    await mount(signIn())
    go('/entrar/registro')
    await mount(signUp)
    const scenes = [...document.querySelectorAll('.en-scene')]
    expect(scenes.map((el) => el.className)).toEqual([
      'en-scene en-scene--gate',
      'en-scene en-scene--temple en-scene--in',
    ])
    // La animación de algo de dentro no cuenta.
    const end = () => new Event('animationend', { bubbles: true })
    await act(async () => void q('.en-scene--in .en-body')!.dispatchEvent(end()))
    expect(document.querySelectorAll('.en-scene')).toHaveLength(2)
    await act(async () => void q('.en-scene--in')!.dispatchEvent(end()))
    expect([...document.querySelectorAll('.en-scene')].map((el) => el.className)).toEqual([
      'en-scene en-scene--temple',
    ])
  })

  it('pedir otra contraseña lleva al buzón sin cambiar de dirección', async () => {
    go('/entrar/restablecer')
    answerWith(json({}))
    await mount(
      <AuthFrame>
        <ResetRequestForm siteKey={undefined} next="/cuenta" hasNext={false} />
      </AuthFrame>,
    )
    expect(says()).toBe(v.keys)
    await type(q('#restablecer-email'), 'ana@ejemplo.com')
    await submit(q<HTMLFormElement>('form'))
    expect(q('.en-scene--in')!.className).toContain('en-scene--mailbox')
    expect(says()).toBe(v.lookMail)
  })

  it('un enlace caducado y la dirección sin confirmar tienen su sitio', async () => {
    go('/entrar/nueva-clave')
    await mount(
      <AuthFrame>
        <NewPasswordForm token={undefined} />
      </AuthFrame>,
    )
    expect(says()).toBe(v.keyExpired)
    go('/entrar/revisa-tu-correo')
    await mount(
      <AuthFrame>
        <CheckEmail next="/cuenta" hasNext={false} siteKey={undefined} beta={false} />
      </AuthFrame>,
    )
    expect(says()).toBe(v.mailbox)
    expect(q('.en-letter')).not.toBeNull()
  })
})
