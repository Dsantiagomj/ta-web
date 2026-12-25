import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { destinationOf } from '@/components/members/entrar/destination'
import { entrarStrings } from '@/components/members/entrar/entrar-strings'
import { SignInForm } from '@/components/members/entrar/SignInForm'
import { SignUpForm } from '@/components/members/entrar/SignUpForm'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))

// /entrar dice para qué se entra cuando se viene de una página que pide cuenta, de una lista
// cerrada: lo que traiga la URL no se enseña nunca.

const shared = {
  hasNext: true,
  providers: [],
  beta: false,
  privacyHref: '/privacidad',
  termsHref: null,
} as const

const signIn = (next: string) =>
  renderToStaticMarkup(<SignInForm {...shared} next={next} notice={null} />)
const signUp = (next: string) =>
  renderToStaticMarkup(<SignUpForm {...shared} next={next} siteKey={undefined} />)

describe('a dónde iba quien llega a /entrar', () => {
  it.each([
    ['/tablero', 'tablero'],
    ['/tablero?anuncio=12&vista=mios', 'tablero'],
    ['/intercambios', 'intercambios'],
    ['/intercambios?con=3', 'intercambios'],
    ['/juegos', 'juegos'],
    ['/juegos/mapa?jugar=reto', 'juegos'],
    ['/grupo/Ab3-x', 'grupo'],
    ['/guardadas', 'guardadas'],
    ['/cuenta', 'cuenta'],
    ['/cuenta/perfil', 'cuenta'],
    ['/cuenta/privacidad', 'cuenta'],
    ['/seis-pies?x=1#comentarios', 'comentarios'],
  ])('%s es «%s»', (next, key) => {
    expect(destinationOf(next)).toBe(key)
  })

  it.each([
    '/',
    '/seis-pies',
    '/tableros',
    '/tablero/otro',
    '/cuenta/bienvenida?next=/tablero',
    '/otra?next=/tablero',
    '/constructor',
    '/seis-pies#tablero',
  ])('%s no tiene texto propio', (next) => {
    expect(destinationOf(next)).toBeNull()
  })
})

describe('la entradilla de /entrar', () => {
  it('dice para qué se entra y que después se sigue', () => {
    expect(signIn('/tablero')).toContain('Entra para ver el tablero. Después sigues donde ibas.')
    expect(signUp('/intercambios')).toContain(
      'Crea tu cuenta para ver los intercambios de almas. Es gratis, y después sigues donde ibas.',
    )
  })

  it('una cuenta nueva no tiene guías guardadas ni ajustes: ahí queda la de siempre', () => {
    expect(signIn('/guardadas')).toContain('Entra para ver tus guías guardadas.')
    expect(signUp('/guardadas')).toContain(entrarStrings.signUp.lead)
    expect(signUp('/cuenta')).toContain(entrarStrings.signUp.lead)
  })

  it('sin destino, o con uno que no está en la lista, la de siempre y nada de la URL', () => {
    const plain = renderToStaticMarkup(
      <SignInForm {...shared} hasNext={false} next="/cuenta" notice={null} />,
    )
    expect(plain).toContain(entrarStrings.signIn.lead)
    const other = signIn('/llama-ya-al-555')
    expect(other).toContain(entrarStrings.signIn.lead)
    // Solo viaja en los enlaces, nunca como texto.
    expect(other.replace(/<[^>]*>/g, '')).not.toContain('llama-ya')
  })
})
