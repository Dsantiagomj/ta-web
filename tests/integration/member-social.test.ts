import { randomInt } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { MEMBER_SESSION_COOKIE } from '@/lib/members/auth'
import { setMemberEmailTransport } from '@/lib/members/email'

import {
  GOOD_PASSWORD,
  ORIGIN,
  authFor,
  cookieFrom,
  fakeNetwork,
  follow,
  freshEmail,
  oauthCallback,
  postJson,
  recordEmails,
  redirectOf,
  signIn,
  signUp,
} from './fixtures/member-auth-harness'
import { startPayload } from './payload'

// AUTH-4, AUTH-5 y AUTH-6: entrar con Google y con Discord y enlazar cuentas. El OAuth se
// simula en la frontera del proveedor (el intercambio del código y la ficha de usuario, ver
// `fakeNetwork`); lo demás es el handler de Better Auth con las opciones de la app y una
// base real. La regla de fondo (docs/legacy/security.md, «Takeover by account linking»): solo
// se enlaza solo con un correo verificado de Google, y un correo de Discord sin verificar ni
// enlaza ni cuenta como verificado.
let payload: Payload
let auth: ReturnType<typeof authFor>
let mail: ReturnType<typeof recordEmails>
let network: ReturnType<typeof fakeNetwork>

const PROVIDERS = {
  GOOGLE_CLIENT_ID: 'google-id',
  GOOGLE_CLIENT_SECRET: 'google-secret',
  DISCORD_CLIENT_ID: 'discord-id',
  DISCORD_CLIENT_SECRET: 'discord-secret',
}

beforeAll(async () => {
  payload = await startPayload()
  auth = authFor(payload, PROVIDERS)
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

async function rows<T>(query: ReturnType<typeof sql>): Promise<T[]> {
  return (await payload.db.drizzle.execute(query)).rows as T[]
}

async function memberByEmail(email: string) {
  const [member] = await rows<{ id: string; email_verified: boolean }>(
    sql`SELECT id, email_verified FROM member WHERE email = ${email}`,
  )
  return member
}

async function providersOf(email: string) {
  const found = await rows<{ provider_id: string }>(sql`
    SELECT a.provider_id FROM member_account a JOIN member m ON m.id = a.user_id
    WHERE m.email = ${email} ORDER BY a.provider_id`)
  return found.map((row) => row.provider_id)
}

async function memberCount(email: string) {
  const [found] = await rows<{ n: number }>(
    sql`SELECT count(*)::int AS n FROM member WHERE email = ${email}`,
  )
  return found!.n
}

async function sessionCount(email: string) {
  const [found] = await rows<{ n: number }>(sql`
    SELECT count(*)::int AS n FROM member_session s JOIN member m ON m.id = s.user_id
    WHERE m.email = ${email}`)
  return found!.n
}

/** Un miembro de correo y clave con el correo verificado; devuelve su cookie de sesión. */
async function passwordMember(email: string) {
  expect((await signUp(auth, email)).status).toBe(200)
  await follow(auth, mail.to(email, 'verification')[0]!.url)
  const response = await signIn(auth, email)
  expect(response.status).toBe(200)
  return cookieFrom(response, MEMBER_SESSION_COOKIE)!
}

/** Discord numera sus cuentas con enteros enormes; Google, con números también. */
const freshAccountId = () => String(randomInt(1, 2 ** 31) * 1_000_003 + randomInt(1_000_000))

const profile = (email: string | null, verified: boolean, id = freshAccountId()) => ({
  id,
  email,
  verified,
})

// Volver de Google o Discord sin un `state` que el servidor reconozca: tardar más de diez minutos,
// volver atrás o abrir dos veces el enlace de vuelta. Con el `state` se pierde también la URL de
// error del botón; el aviso lo da /entrar (`noticeOf`, entrar-server.ts), no la portada.
describe('un callback sin estado conocido acaba en /entrar', () => {
  const callback = '/api/auth/callback'

  it.each([
    [`${callback}/google?code=x&state=no-existe`, 'state_mismatch'],
    [`${callback}/discord?code=x&state=no-existe`, 'state_mismatch'],
    [`${callback}/google?code=x`, 'state_not_found'],
    // La página de error de Better Auth, si alguien llega a ella por otro camino.
    ['/api/auth/error?error=state_mismatch', 'state_mismatch'],
  ])('%s', async (path, code) => {
    const response = await follow(auth, `${ORIGIN}${path}`)
    expect(response.status).toBe(302)
    const target = redirectOf(response)
    expect(target?.pathname).toBe('/entrar')
    expect(target?.searchParams.get('error')).toBe(code)
    expect(cookieFrom(response, MEMBER_SESSION_COOKIE)).toBeUndefined()
  })
})

describe('Google (AUTH-4)', () => {
  it('un miembro nuevo con correo verificado se registra verificado y entra', async () => {
    const email = freshEmail()
    const response = await oauthCallback(auth, network, 'google', profile(email, true))
    expect(redirectOf(response)?.pathname).toBe('/cuenta')
    expect(cookieFrom(response, MEMBER_SESSION_COOKIE)).toBeDefined()
    expect(await memberByEmail(email)).toMatchObject({ email_verified: true })
    expect(await providersOf(email)).toEqual(['google'])
    // El alta no crea personaje: el miembro lo crea en /cuenta/bienvenida.
    const profiles = await rows<{ name: string }>(sql`
      SELECT p.name FROM member_profile p JOIN member m ON m.id = p.member_id WHERE m.email = ${email}`)
    expect(profiles).toEqual([])
  })

  it('con un correo verificado de un miembro de correo y clave, enlaza con él en vez de crear otro', async () => {
    const email = freshEmail()
    await passwordMember(email)
    const before = await memberByEmail(email)

    const response = await oauthCallback(auth, network, 'google', profile(email, true))
    expect(redirectOf(response)?.pathname).toBe('/cuenta')
    expect(cookieFrom(response, MEMBER_SESSION_COOKIE)).toBeDefined()
    expect(await memberCount(email)).toBe(1)
    expect(await providersOf(email)).toEqual(['credential', 'google'])
    const [session] = await rows<{ user_id: string }>(sql`
      SELECT s.user_id FROM member_session s JOIN member m ON m.id = s.user_id
      WHERE m.email = ${email} ORDER BY s.created_at DESC LIMIT 1`)
    expect(session?.user_id).toBe(before!.id)
  })

  it('con un correo sin verificar no enlaza ni entra, aunque exista un miembro con ese correo', async () => {
    const email = freshEmail()
    await passwordMember(email)

    const response = await oauthCallback(auth, network, 'google', profile(email, false))
    expect(cookieFrom(response, MEMBER_SESSION_COOKIE)).toBeUndefined()
    expect(redirectOf(response)?.pathname).toBe('/error')
    expect(await providersOf(email)).toEqual(['credential'])
    expect(await memberCount(email)).toBe(1)
  })

  it('con un correo sin verificar tampoco registra a nadie', async () => {
    const email = freshEmail()
    const response = await oauthCallback(auth, network, 'google', profile(email, false))
    expect(cookieFrom(response, MEMBER_SESSION_COOKIE)).toBeUndefined()
    expect(redirectOf(response)?.pathname).toBe('/error')
    expect(await memberCount(email)).toBe(0)
    expect(await providersOf(email)).toEqual([])
    expect(mail.to(email)).toEqual([])
  })

  it('un correo de Google distinto nunca enlaza: es otro miembro', async () => {
    const mine = freshEmail()
    const other = freshEmail()
    await passwordMember(mine)

    await oauthCallback(auth, network, 'google', profile(other, true))
    expect(await providersOf(mine)).toEqual(['credential'])
    expect(await providersOf(other)).toEqual(['google'])
  })

  it('sobre un miembro de correo sin verificar no enlaza', async () => {
    const email = freshEmail()
    expect((await signUp(auth, email)).status).toBe(200)

    const response = await oauthCallback(auth, network, 'google', profile(email, true))
    expect(cookieFrom(response, MEMBER_SESSION_COOKIE)).toBeUndefined()
    expect(await providersOf(email)).toEqual(['credential'])
    expect((await memberByEmail(email))?.email_verified).toBe(false)
  })

  it('una segunda entrada con la misma cuenta de Google vuelve al mismo miembro', async () => {
    const email = freshEmail()
    const same = profile(email, true)
    await oauthCallback(auth, network, 'google', same)
    const first = await memberByEmail(email)
    const again = await oauthCallback(auth, network, 'google', same)
    expect(cookieFrom(again, MEMBER_SESSION_COOKIE)).toBeDefined()
    expect(await memberCount(email)).toBe(1)
    expect((await memberByEmail(email))?.id).toBe(first!.id)
    expect(await providersOf(email)).toEqual(['google'])
  })
})

describe('Discord (AUTH-5)', () => {
  it('un miembro nuevo con correo verificado se registra verificado y entra', async () => {
    const email = freshEmail()
    const response = await oauthCallback(auth, network, 'discord', profile(email, true))
    expect(redirectOf(response)?.pathname).toBe('/cuenta')
    expect(cookieFrom(response, MEMBER_SESSION_COOKIE)).toBeDefined()
    expect(await memberByEmail(email)).toMatchObject({ email_verified: true })
    expect(await providersOf(email)).toEqual(['discord'])
  })

  it('pide solo los permisos «identify email»', async () => {
    const start = await postJson(
      auth,
      '/sign-in/social',
      { provider: 'discord', callbackURL: '/cuenta' },
      { captcha: null },
    )
    const { url } = (await start.json()) as { url: string }
    const target = new URL(url)
    expect(target.origin + target.pathname).toBe('https://discord.com/api/oauth2/authorize')
    expect(target.searchParams.get('scope')).toBe('identify email')
    expect(target.searchParams.get('redirect_uri')).toBe(
      'http://localhost:3000/api/auth/callback/discord',
    )
  })

  it('con el correo sin verificar no crea ni miembro ni cuenta ni sesión ni correo', async () => {
    const email = freshEmail()
    const response = await oauthCallback(auth, network, 'discord', profile(email, false))
    expect(cookieFrom(response, MEMBER_SESSION_COOKIE)).toBeUndefined()
    expect(redirectOf(response)?.pathname).toBe('/error')
    expect(redirectOf(response)?.searchParams.get('error')).toBeTruthy()
    expect(await memberCount(email)).toBe(0)
    expect(await providersOf(email)).toEqual([])
    expect(mail.to(email)).toEqual([])
  })

  it('el ataque previo al registro: sin miembro tras el primer paso, no hay sesión ni con la víctima verificada', async () => {
    const victim = freshEmail()
    const attacker = profile(victim, false)
    const first = await oauthCallback(auth, network, 'discord', attacker)
    expect(cookieFrom(first, MEMBER_SESSION_COOKIE)).toBeUndefined()
    expect(await memberCount(victim)).toBe(0)
    expect(mail.to(victim)).toEqual([])

    // La víctima se registra y verifica su correo por su cuenta; el mismo Discord sigue fuera.
    await passwordMember(victim)
    const second = await oauthCallback(auth, network, 'discord', attacker)
    expect(cookieFrom(second, MEMBER_SESSION_COOKIE)).toBeUndefined()
    expect(await providersOf(victim)).toEqual(['credential'])
  })

  it('un Discord verificado con el correo de un miembro no se une solo: /entrar recibe unable_to_link_account', async () => {
    const email = freshEmail()
    await passwordMember(email)
    const response = await oauthCallback(auth, network, 'discord', profile(email, true))
    expect(cookieFrom(response, MEMBER_SESSION_COOKIE)).toBeUndefined()
    // El código que noticeOf (entrar-server.ts) traduce a «vincula Discord desde tu perfil».
    expect(redirectOf(response)?.searchParams.get('error')).toBe('unable_to_link_account')
    expect(await providersOf(email)).toEqual(['credential'])
  })

  it('un Discord sin correo no crea cuenta ni sesión: /entrar recibe email_not_found', async () => {
    const id = freshAccountId()
    const response = await oauthCallback(auth, network, 'discord', profile(null, false, id))
    expect(cookieFrom(response, MEMBER_SESSION_COOKIE)).toBeUndefined()
    // El código que noticeOf (entrar-server.ts) traduce a «añade un correo en Discord».
    expect(redirectOf(response)?.searchParams.get('error')).toBe('email_not_found')
    const accounts = await rows(sql`SELECT 1 FROM member_account WHERE account_id = ${id}`)
    expect(accounts).toEqual([])
  })

  it('sin verificar, el código es otro: el aviso de /entrar no confirma que el correo tenga cuenta', async () => {
    const email = freshEmail()
    await passwordMember(email)
    const response = await oauthCallback(auth, network, 'discord', profile(email, false))
    expect(redirectOf(response)?.searchParams.get('error')).not.toBe('unable_to_link_account')
  })

  it('el ataque: un Discord sin verificar con el correo de un miembro no entra a su cuenta', async () => {
    const victim = freshEmail()
    await passwordMember(victim)
    const before = await memberByEmail(victim)
    const sessionsBefore = await sessionCount(victim)

    const response = await oauthCallback(auth, network, 'discord', profile(victim, false))
    expect(cookieFrom(response, MEMBER_SESSION_COOKIE)).toBeUndefined()
    expect(redirectOf(response)?.pathname).toBe('/error')
    expect(await providersOf(victim)).toEqual(['credential'])
    expect(await sessionCount(victim)).toBe(sessionsBefore)
    expect(await memberCount(victim)).toBe(1)
    expect((await memberByEmail(victim))?.id).toBe(before!.id)
  })

  it('aunque Discord diga que el correo está verificado, no enlaza solo con un miembro: eso se hace desde /cuenta', async () => {
    const victim = freshEmail()
    await passwordMember(victim)

    const response = await oauthCallback(auth, network, 'discord', profile(victim, true))
    expect(cookieFrom(response, MEMBER_SESSION_COOKIE)).toBeUndefined()
    expect(redirectOf(response)?.pathname).toBe('/error')
    expect(await providersOf(victim)).toEqual(['credential'])
  })

  it('un correo de Discord distinto nunca enlaza: es otro miembro', async () => {
    const mine = freshEmail()
    const other = freshEmail()
    await passwordMember(mine)

    await oauthCallback(auth, network, 'discord', profile(other, true))
    expect(await providersOf(mine)).toEqual(['credential'])
    expect(await providersOf(other)).toEqual(['discord'])
  })

  it('un Discord ya enlazado sigue entrando a su miembro', async () => {
    const email = freshEmail()
    const cookie = await passwordMember(email)
    const discord = profile(email, true)
    const linked = await oauthCallback(auth, network, 'discord', discord, { cookie })
    expect(redirectOf(linked)?.pathname).toBe('/cuenta')

    const again = await oauthCallback(auth, network, 'discord', discord)
    expect(cookieFrom(again, MEMBER_SESSION_COOKIE)).toBeDefined()
    expect(await memberCount(email)).toBe(1)
  })
})

describe('enlazar desde /cuenta con la sesión abierta (AUTH-6)', () => {
  it('Discord con el mismo correo verificado se enlaza al miembro de la sesión', async () => {
    const email = freshEmail()
    const cookie = await passwordMember(email)
    const response = await oauthCallback(auth, network, 'discord', profile(email, true), {
      cookie,
    })
    expect(redirectOf(response)?.pathname).toBe('/cuenta')
    expect(await providersOf(email)).toEqual(['credential', 'discord'])
    expect(await memberCount(email)).toBe(1)
  })

  it('un `idToken` en la petición no enlaza: solo la página del proveedor', async () => {
    const email = freshEmail()
    const cookie = await passwordMember(email)
    for (const provider of ['google', 'discord']) {
      const response = await postJson(
        auth,
        '/link-social',
        { provider, callbackURL: '/cuenta', idToken: { token: 'a.b.c' } },
        { captcha: null, headers: { cookie } },
      )
      expect(response.status).toBe(404)
    }
    expect(await providersOf(email)).toEqual(['credential'])
  })

  it('con el correo sin verificar no se enlaza', async () => {
    const email = freshEmail()
    const cookie = await passwordMember(email)
    const response = await oauthCallback(auth, network, 'discord', profile(email, false), {
      cookie,
    })
    expect(redirectOf(response)?.pathname).toBe('/error')
    expect(await providersOf(email)).toEqual(['credential'])
  })

  it('con otro correo no se enlaza', async () => {
    const email = freshEmail()
    const cookie = await passwordMember(email)
    const response = await oauthCallback(auth, network, 'discord', profile(freshEmail(), true), {
      cookie,
    })
    expect(redirectOf(response)?.pathname).toBe('/error')
    expect(await providersOf(email)).toEqual(['credential'])
  })

  it('una cuenta de Discord que ya es de otro miembro no se pasa a este', async () => {
    const owner = freshEmail()
    const ownerCookie = await passwordMember(owner)
    const shared = profile(owner, true)
    await oauthCallback(auth, network, 'discord', shared, { cookie: ownerCookie })

    const other = freshEmail()
    const otherCookie = await passwordMember(other)
    const response = await oauthCallback(auth, network, 'discord', shared, {
      cookie: otherCookie,
    })
    expect(redirectOf(response)?.pathname).toBe('/error')
    expect(await providersOf(other)).toEqual(['credential'])
    expect(await providersOf(owner)).toEqual(['credential', 'discord'])
  })
})

describe('proveedores apagados', () => {
  it('sin las variables del proveedor, /sign-in/social lo rechaza sin error de servidor', async () => {
    const bare = authFor(payload)
    for (const provider of ['google', 'discord']) {
      const response = await postJson(
        bare,
        '/sign-in/social',
        { provider, callbackURL: '/cuenta' },
        { captcha: null },
      )
      expect(response.status).toBe(404)
      expect(response.status).toBeLessThan(500)
    }
  })

  it('se entra solo por la página del proveedor: un `idToken` en la petición se rechaza', async () => {
    for (const provider of ['google', 'discord']) {
      const response = await postJson(
        auth,
        '/sign-in/social',
        { provider, callbackURL: '/cuenta', idToken: { token: 'a.b.c' } },
        { captcha: null },
      )
      expect(response.status).toBe(404)
      expect(await response.json()).toMatchObject({ code: 'ID_TOKEN_NOT_SUPPORTED' })
    }
  })

  it('con solo Google configurado, Discord sigue apagado', async () => {
    const onlyGoogle = authFor(payload, {
      GOOGLE_CLIENT_ID: 'google-id',
      GOOGLE_CLIENT_SECRET: 'google-secret',
    })
    const google = await postJson(
      onlyGoogle,
      '/sign-in/social',
      { provider: 'google', callbackURL: '/cuenta' },
      { captcha: null },
    )
    expect(google.status).toBe(200)
    const discord = await postJson(
      onlyGoogle,
      '/sign-in/social',
      { provider: 'discord', callbackURL: '/cuenta' },
      { captcha: null },
    )
    expect(discord.status).toBe(404)
  })
})

describe('correo y clave con los proveedores encendidos', () => {
  it('registrarse, verificar y entrar siguen igual', async () => {
    const email = freshEmail()
    expect((await signUp(auth, email, GOOD_PASSWORD)).status).toBe(200)
    expect(cookieFrom(await signIn(auth, email), MEMBER_SESSION_COOKIE)).toBeUndefined()
    await follow(auth, mail.to(email, 'verification')[0]!.url)
    const response = await signIn(auth, email)
    expect(response.status).toBe(200)
    expect(cookieFrom(response, MEMBER_SESSION_COOKIE)).toBeDefined()
  })
})

// Sin el transporte de correo de las pruebas, ningún envío se queda colgado entre archivos.
afterAll(() => setMemberEmailTransport(undefined))
