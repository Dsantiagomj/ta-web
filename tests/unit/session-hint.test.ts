import { describe, expect, it } from 'vitest'

import { LAST_METHOD_COOKIE, MEMBER_SESSION_COOKIE } from '@/lib/members/auth'
import { hintFromAuth, hintFromMe, sessionEnded } from '@/lib/members/session-hint'
import { MAY_HAVE_SESSION, SESSION_HINT_COOKIE } from '@/lib/site/session-hint'
import { PREMIUM_HINT_COOKIE } from '@/lib/theme/premium-themes'

// SA-12: el indicio de sesión. Decide si el navegador pregunta a /api/me; nunca quién es nadie.
const ON = 'ta-member=1; Path=/; Max-Age=31536000; SameSite=Lax'
const OFF = 'ta-member=; Path=/; Max-Age=0; SameSite=Lax'

describe('cuándo se pregunta a /api/me (MAY_HAVE_SESSION)', () => {
  it('los nombres son los de las cookies de verdad', () => {
    expect(SESSION_HINT_COOKIE).toBe('ta-member')
    expect(PREMIUM_HINT_COOKIE).toBe('ta-premium')
    expect(LAST_METHOD_COOKIE).toBe('ta-last-method')
    expect(MEMBER_SESSION_COOKIE).toBe('ta-session')
  })

  it.each([
    'ta-member=1',
    'ta-mode=dark; ta-member=1; ta-theme=ocre',
    // La pista de Premium cuenta sola: un Premium nunca se queda sin preguntar.
    'ta-premium=1',
    'ta-member=0; ta-premium=1',
    // Transición: una sesión de antes del indicio.
    'ta-last-method=google',
    'ta-mode=dark; ta-last-method=email; ta-theme=ocre',
    'ta-member=1; ta-last-method=email',
  ])('sí con «%s»', (cookie) => expect(MAY_HAVE_SESSION.test(cookie)).toBe(true))

  it.each([
    '',
    'ta-mode=dark; ta-theme=ocre',
    'ta-member=0',
    // Ya se preguntó y no había sesión.
    'ta-member=0; ta-last-method=google',
    'ta-last-method=google; ta-member=0',
    'ta-premium=0',
    'xta-member=1',
    'xta-last-method=email',
    'otra=ta-member=1',
  ])('no con «%s»', (cookie) => expect(MAY_HAVE_SESSION.test(cookie)).toBe(false))
})

describe('hintFromAuth: lo que hace una respuesta de /api/auth', () => {
  it('abrir sesión lo pone, con Secure si la sesión va con https', () => {
    expect(hintFromAuth(['ta-session=tok.firma; Max-Age=2592000; Path=/; HttpOnly'])).toBe(ON)
    // «No recordarme»: la cookie de sesión va sin Max-Age.
    expect(hintFromAuth(['ta-session=tok.firma; Path=/; HttpOnly'])).toBe(ON)
    expect(hintFromAuth(['__Secure-ta-session=tok.firma; Path=/; Secure'])).toBe(`${ON}; Secure`)
  })

  it('cerrarla lo quita, y de varias líneas manda la última', () => {
    const closed = 'ta-session=; Max-Age=0; Path=/; HttpOnly'
    const open = 'ta-session=tok.firma; Max-Age=2592000; Path=/'
    expect(hintFromAuth([closed])).toBe(OFF)
    expect(hintFromAuth(['__Secure-ta-session=; Max-Age=0; Path=/'])).toBe(OFF)
    expect(hintFromAuth([closed, open])).toBe(ON)
    expect(hintFromAuth([open, closed])).toBe(OFF)
  })

  it('las demás cookies no lo tocan', () => {
    expect(hintFromAuth([])).toBeNull()
    expect(hintFromAuth(['ta-session-data=x; Path=/', 'ta-last-method=email; Path=/'])).toBeNull()
  })
})

describe('hintFromMe: lo que hace una respuesta de /api/me', () => {
  it('con sesión lo pone o lo renueva: así lo recibe quien ya estaba dentro', () => {
    expect(hintFromMe('ta-session=x; ta-last-method=email', true)).toBe(ON)
    expect(hintFromMe('__Secure-ta-session=x; ta-member=1', true)).toBe(`${ON}; Secure`)
  })

  it('sin sesión y con el indicio (caducó, o la cookie quedó sola), lo quita', () => {
    expect(hintFromMe('ta-member=1; ta-session=caducada', false)).toBe(OFF)
    expect(hintFromMe('ta-member=1', false)).toBe(OFF)
  })

  it('sin sesión y sin el indicio no manda nada: una respuesta lenta no pisa la entrada que hubo entretanto', () => {
    expect(hintFromMe('ta-last-method=google', false)).toBeNull()
    expect(hintFromMe('ta-member=0; ta-last-method=google', false)).toBeNull()
    // Con el indicio lo quita, sin apuntar el 0: si alguien entró entretanto, se vuelve a preguntar.
    expect(hintFromMe('ta-member=1; ta-last-method=google', false)).toBe(OFF)
    expect(MAY_HAVE_SESSION.test('ta-last-method=google')).toBe(true)
  })

  it('en la beta, un «sin sesión» con la cookie de sesión puesta no toca el indicio: puede ser la lista, que falló', () => {
    for (const session of ['ta-session=x', '__Secure-ta-session=x']) {
      expect(hintFromMe(`${session}; ta-member=1; ta-last-method=email`, false, true)).toBeNull()
    }
    expect(hintFromMe('ta-member=1', false, true)).toBe(OFF)
    expect(hintFromMe('ta-session-data=x; ta-member=1', false, true)).toBe(OFF)
    expect(hintFromMe('ta-session=x', true, true)).toBe(ON)
  })

  it('un visitante sin nada no recibe ninguna cookie', () => {
    expect(hintFromMe(null, false)).toBeNull()
    expect(hintFromMe('ta-mode=dark', false)).toBeNull()
  })
})

describe('sessionEnded: cuándo el navegador puede apuntar que no hay sesión', () => {
  it('solo si se preguntó por ta-last-method y sin ningún indicio', () => {
    expect(sessionEnded('ta-mode=dark; ta-last-method=google')).toBe(true)
    // La cookie de una sesión caducada no lo impide fuera de la beta.
    expect(sessionEnded('ta-session=caducada; ta-last-method=google')).toBe(true)
    expect(sessionEnded('ta-member=1; ta-last-method=google')).toBe(false)
    expect(sessionEnded('ta-member=0; ta-last-method=google')).toBe(false)
    expect(sessionEnded('ta-mode=dark')).toBe(false)
    expect(sessionEnded(null)).toBe(false)
  })

  it('en la beta no, si trae la cookie de sesión: puede ser la lista, que falló', () => {
    expect(sessionEnded('ta-last-method=email; ta-session=x', true)).toBe(false)
    expect(sessionEnded('ta-last-method=email; __Secure-ta-session=x', true)).toBe(false)
    expect(sessionEnded('ta-last-method=email', true)).toBe(true)
  })
})
