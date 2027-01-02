import { randomUUID } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import { eq } from '@payloadcms/db-postgres/drizzle'
import { captureException } from '@sentry/nextjs'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import sharp from 'sharp'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { handleCommentsPost } from '@/lib/comments/http'
import { createMemberAuth } from '@/lib/members/auth'
import { handleAvatarPost } from '@/lib/members/avatar-http'
import { MemberGoneError, replyToFailure } from '@/lib/members/gone'
import { handleNotesPut } from '@/lib/members/notes-http'
import { handleProfilePost } from '@/lib/members/profiles-http'
import {
  handleImportOfferPost,
  handleImportsPost,
  handleProgressGet,
  handleProgressPost,
  type ProgressDeps,
} from '@/lib/members/progress-http'
import { member, memberEntitlement, memberProfile } from '@/lib/members/schema'
import { handleSavedGuidePut } from '@/lib/saved-guides/http'

import { startPayload } from './payload'

// Una cuenta borrada mientras una petición suya sigue en marcha: ya no hay sesión, así que la
// respuesta es 401, la misma que recibe la petición siguiente, y Sentry no recibe nada.
vi.mock('@sentry/nextjs', async (original) => ({
  ...(await original<typeof import('@sentry/nextjs')>()),
  captureException: vi.fn(),
}))

const ORIGIN = 'http://localhost:3000'
const ENV = {
  BETTER_AUTH_SECRET: 'secreto-de-pruebas-de-integracion-de-miembros-0123456789',
  BETTER_AUTH_URL: ORIGIN,
  MEMBERS_ENABLED: '1',
}
const GUIDE = 1

let payload: Payload
let auth: ReturnType<typeof newAuth>

const newAuth = () => createMemberAuth(payload.db.drizzle, { env: ENV, plugins: [testUtils()] })

beforeAll(async () => {
  vi.stubEnv('MEMBERS_ENABLED', '1')
  payload = await startPayload()
  auth = newAuth()
  const db = payload.db.drizzle
  // El límite de peticiones es lo primero que se escribe después de leer la sesión: ahí
  // desaparece la cuenta de los correos «borrada-…».
  await db.execute(
    sql.raw(`create or replace function borra_miembro() returns trigger language plpgsql as
      $$ begin
        delete from member where email like 'borrada-%' and position(id in new.key) > 0;
        return new;
      end $$`),
  )
  await db.execute(
    sql.raw(`create or replace trigger borra_miembro before insert on member_rate_limit
      for each row execute function borra_miembro()`),
  )
})

afterAll(async () => {
  await payload.db.drizzle.execute(sql.raw('drop function borra_miembro() cascade'))
  await payload.destroy()
  vi.unstubAllEnvs()
})

beforeEach(() => {
  vi.mocked(captureException).mockClear()
})

/** Un miembro Premium (con el correo «borrada-…», su cuenta desaparece en la petición), para que ninguna ruta responda antes por el plan. */
async function newMember(prefix = 'borrada') {
  const { test } = await auth.$context
  const id = randomUUID()
  const email = `${prefix}-${id}@torrentearcano.test`
  await test.saveUser(test.createUser({ id, email, name: 'Aventurera' }))
  await payload.db.drizzle.insert(memberEntitlement).values({
    memberId: id,
    source: 'manual',
    plan: 'premium',
    status: 'active',
    currentPeriodEnd: new Date(Date.now() + 86_400_000),
  })
  // Con personaje: comentar lo pide.
  await payload.db.drizzle
    .insert(memberProfile)
    .values({ memberId: id, name: 'Lin', breedId: 12, gender: 'f', isDefault: true })
  return { id, headers: await test.getAuthHeaders({ userId: id }) }
}

function request(headers: Headers, body: unknown, method = 'POST') {
  const h = new Headers(headers)
  h.set('origin', ORIGIN)
  const image = body instanceof Uint8Array
  h.set('content-type', image ? 'image/png' : 'application/json')
  const sent = image ? new Uint8Array(body) : JSON.stringify(body)
  return new Request(`${ORIGIN}/api/x`, {
    method,
    headers: h,
    ...(method !== 'GET' && { body: sent }),
  })
}

const deps = () => ({ auth, db: payload.db.drizzle, env: ENV })

/** La sesión de siempre, con la cuenta borrada justo después de leerla la primera vez. */
function goneAfterSession(): NonNullable<ProgressDeps['auth']> {
  return {
    api: {
      getSession: async (context) => {
        const session = await auth.api.getSession(context)
        if (session) {
          await payload.db.drizzle.delete(member).where(eq(member.id, session.user.id))
        }
        return session
      },
    },
  }
}
const guidePublished = async () => true
const guides = async (ids: number[]) =>
  ids.map((id) => ({
    id,
    slug: 'guia',
    title: 'Guía',
    zone: null,
    level: null,
    contentUpdatedAt: null,
    changeNote: null,
  }))

const pixel = () =>
  sharp({ create: { width: 8, height: 8, channels: 3, background: '#123456' } })
    .png()
    .toBuffer()
const step = 'a'.repeat(24)

const ROUTES: [string, (headers: Headers) => Promise<Response>][] = [
  ['crear un personaje', (h) => handleProfilePost(request(h, { name: 'Otro' }), deps())],
  [
    'leer el progreso',
    // Leer no escribe ningún contador en la base: la cuenta desaparece al leer su sesión.
    (h) => handleProgressGet(request(h, null, 'GET'), { ...deps(), auth: goneAfterSession() }),
  ],
  [
    'guardar progreso',
    (h) =>
      handleProgressPost(request(h, { entries: [{ kind: 'soul', key: '1', at: 10 }] }), deps()),
  ],
  ['contestar el aviso de importar', (h) => handleImportOfferPost(request(h, {}), deps())],
  ['empezar una importación', (h) => handleImportsPost(request(h, {}), deps())],
  [
    'guardar una nota',
    (h) =>
      handleNotesPut(request(h, { guide: GUIDE, step, text: 'Nota' }, 'PUT'), {
        ...deps(),
        guidePublished,
      }),
  ],
  [
    'comentar',
    (h) =>
      handleCommentsPost(request(h, { guideId: GUIDE, body: 'Gracias por la guía' }), {
        ...deps(),
        guidePublished,
      }),
  ],
  [
    'guardar una guía',
    (h) => handleSavedGuidePut(request(h, {}, 'PUT'), String(GUIDE), { ...deps(), guides }),
  ],
  ['subir la imagen', async (h) => handleAvatarPost(request(h, await pixel()), deps())],
]

describe('la cuenta se borra durante una petición suya', () => {
  it.each(ROUTES)('%s: 401 y ningún error apuntado', async (_name, call) => {
    const { id, headers } = await newMember()

    const response = await call(headers)

    const left = await payload.db.drizzle.select().from(member).where(eq(member.id, id))
    expect(left).toHaveLength(0)
    expect(response.status).toBe(401)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(captureException).not.toHaveBeenCalled()
  })
})

// Lo mismo visto con la cuenta en su sitio es un defecto del sitio: 500, y Sentry lo recibe.
describe('un fallo que parece de cuenta borrada, con la cuenta en su sitio', () => {
  const missing = (constraint: string) =>
    Object.assign(new Error('fallo de prueba'), { code: '23503', constraint })
  const reply = (status: number) => new Response(null, { status })

  it.each([
    ['una clave foránea hacia el miembro', missing('member_comment_member_id_member_id_fk')],
    [
      'una clave foránea hacia el personaje',
      new Error('Failed query', {
        cause: missing('member_progress_profile_id_member_profile_id_fk'),
      }),
    ],
    ['un miembro que no se encontró', new MemberGoneError()],
  ])('%s: 500 y queda en Sentry', async (_name, error) => {
    const { headers } = await newMember('sigue')
    const response = await replyToFailure(error, reply, request(headers, {}), deps())
    expect(response.status).toBe(500)
    expect(captureException).toHaveBeenCalledExactlyOnceWith(error)
  })

  it('en una ruta: escribir con un miembro equivocado no cierra la sesión', async () => {
    const { headers } = await newMember('sigue')
    const db = payload.db.drizzle
    await db.execute(
      sql.raw(`create or replace function otro_miembro() returns trigger language plpgsql as
        $$ begin new.member_id := 'nadie'; return new; end $$`),
    )
    await db.execute(
      sql.raw(`create or replace trigger otro_miembro before insert on member_comment
        for each row execute function otro_miembro()`),
    )
    try {
      const comment = request(headers, { guideId: GUIDE, body: 'Gracias por la guía' })
      const response = await handleCommentsPost(comment, { ...deps(), guidePublished })
      expect(response.status).toBe(500)
    } finally {
      await db.execute(sql.raw('drop function otro_miembro() cascade'))
    }
    expect(captureException).toHaveBeenCalledOnce()
  })

  it('si no se puede mirar la cuenta, es un error y quedan los dos en Sentry', async () => {
    const down = new Error('base caída')
    const broken = { api: { getSession: () => Promise.reject(down) } }
    const error = new MemberGoneError()
    const response = await replyToFailure(error, reply, request(new Headers(), {}), {
      ...deps(),
      auth: broken,
    })
    expect(response.status).toBe(500)
    expect(vi.mocked(captureException).mock.calls).toEqual([[down], [error]])
  })
})
