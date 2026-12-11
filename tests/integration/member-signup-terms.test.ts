import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  authFor,
  fakeNetwork,
  freshEmail,
  recordEmails,
  signIn,
  signUp,
} from './fixtures/member-auth-harness'
import { startPayload } from './payload'

// UX-3 (C1): la casilla de términos y privacidad no se queda en el atributo `required` del
// HTML. Un registro sin `acceptTerms: true` lo rechaza el servidor con un código estable
// (`TERMS_NOT_ACCEPTED`, traducido en auth-strings.ts), antes de crear nada ni enviar nada.
let payload: Payload
let mail: ReturnType<typeof recordEmails>
let network: ReturnType<typeof fakeNetwork>

beforeAll(async () => {
  payload = await startPayload()
})

afterAll(async () => {
  await payload.destroy()
})

beforeEach(() => {
  mail = recordEmails()
  network = fakeNetwork()
})

afterEach(() => {
  mail.stop()
  network.restore()
})

describe('registro sin aceptar los términos', () => {
  it.each([
    ['sin el campo', undefined],
    ['con false', false],
    ['con el texto "true"', 'true'],
    ['con "on", el valor de una casilla de HTML', 'on'],
  ])('%s: 400 TERMS_NOT_ACCEPTED, ningún miembro y ningún correo', async (_name, acceptTerms) => {
    const auth = authFor(payload)
    const email = freshEmail()
    const response = await signUp(auth, email, undefined, { acceptTerms })
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ code: 'TERMS_NOT_ACCEPTED' })
    expect(mail.to(email)).toHaveLength(0)
    // Nada se creó: el mismo correo se registra después con la casilla marcada.
    expect((await signUp(auth, email)).status).toBe(200)
    expect(mail.to(email, 'verification')).toHaveLength(1)
  })

  it('con acceptTerms true se registra y la entrada no la pide', async () => {
    const auth = authFor(payload)
    const email = freshEmail()
    expect((await signUp(auth, email)).status).toBe(200)
    // Sin verificar, entrar da 403 (EMAIL_NOT_VERIFIED): la casilla no interviene.
    expect((await signIn(auth, email)).status).toBe(403)
  })

  it('en la beta, un correo fuera de la lista recibe el mismo 400 que uno de la lista', async () => {
    const listed = freshEmail()
    const stranger = freshEmail()
    const auth = authFor(payload, {
      MEMBERS_ENABLED: '1',
      MEMBERS_BETA_EMAILS: listed,
    })
    const [inList, outOfList] = await Promise.all([
      signUp(auth, listed, undefined, { acceptTerms: undefined }),
      signUp(auth, stranger, undefined, { acceptTerms: undefined }),
    ])
    expect(inList.status).toBe(400)
    expect(outOfList.status).toBe(400)
    expect(await outOfList.json()).toEqual(await inList.json())
  })

  it('el rechazo no cuenta como un correo ya registrado ni delata a un miembro', async () => {
    const auth = authFor(payload)
    const email = freshEmail()
    expect((await signUp(auth, email)).status).toBe(200)
    const again = await signUp(auth, email, undefined, { acceptTerms: false })
    expect(again.status).toBe(400)
    expect(await again.json()).toMatchObject({ code: 'TERMS_NOT_ACCEPTED' })
  })
})
