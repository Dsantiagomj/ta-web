import { randomUUID } from 'node:crypto'

import { and, eq, inArray } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { exportAccountData } from '@/lib/members/account-data'
import { GrantError, grantPremium, revokeEntitlement } from '@/lib/members/grants'
import { member, memberEntitlement, memberSupportPayment } from '@/lib/members/schema'
import { handleKofiWebhook } from '@/lib/support/kofi-http'
import { assignPayment, waitingPayments } from '@/lib/support/panel'
import { claimSupport, emailKey, supportCodeOf, sweepWaiting } from '@/lib/support/payments'

import {
  authFor,
  fakeNetwork,
  freshEmail,
  recordEmails,
  registerVerified,
  SECRET,
  signIn,
} from './fixtures/member-auth-harness'
import { startPayload } from './payload'

const DAY = 24 * 60 * 60 * 1000
const NOW = new Date('2027-01-10T00:00:00Z')
const TOKEN = 'token-de-kofi-de-prueba'
const ENV = { MEMBERS_ENABLED: '1', KOFI_WEBHOOK_TOKEN: TOKEN, BETTER_AUTH_SECRET: SECRET }
const ADMIN = { role: 'admin' }

const captured = vi.hoisted(() => [] as unknown[])
const alerts = vi.hoisted(() => [] as string[])
vi.mock('@sentry/nextjs', async (original) => ({
  ...(await original<object>()),
  captureException: (error: unknown) => captured.push(error),
  captureMessage: (message: string) => alerts.push(message),
}))

let payload: Payload
const db = () => payload.db.drizzle
const members: string[] = []
const refs: string[] = []

beforeAll(async () => {
  payload = await startPayload()
})

afterAll(async () => {
  if (members.length) await db().delete(member).where(inArray(member.id, members))
  if (refs.length) {
    await db().delete(memberSupportPayment).where(inArray(memberSupportPayment.ref, refs))
  }
  await payload.destroy()
})

async function newMember({ verified = true } = {}) {
  const id = randomUUID()
  const email = `apoyo-${id}@torrentearcano.test`
  members.push(id)
  await db().insert(member).values({ id, name: 'Miembro', email, emailVerified: verified })
  return { id, email }
}

function notice(change: Record<string, unknown> = {}) {
  const ref = `t-${randomUUID()}`
  refs.push(ref)
  return {
    verification_token: TOKEN,
    message_id: randomUUID(),
    timestamp: NOW.toISOString(),
    type: 'Donation',
    from_name: 'Ana',
    message: '',
    amount: '4.00',
    currency: 'EUR',
    email: `nadie-${randomUUID()}@torrentearcano.test`,
    kofi_transaction_id: ref,
    ...change,
  }
}

const send = (data: unknown, { env = {}, now = NOW }: { env?: object; now?: Date } = {}) =>
  handleKofiWebhook(
    new Request('http://localhost:3000/api/apoyos/kofi', {
      method: 'POST',
      body: new URLSearchParams({ data: typeof data === 'string' ? data : JSON.stringify(data) }),
    }),
    { db: db(), env: { ...ENV, ...env }, now: () => now.getTime() },
  )

const rightsOf = (memberId: string) =>
  db()
    .select({
      id: memberEntitlement.id,
      source: memberEntitlement.source,
      plan: memberEntitlement.plan,
      status: memberEntitlement.status,
      end: memberEntitlement.currentPeriodEnd,
      ref: memberEntitlement.providerRef,
    })
    .from(memberEntitlement)
    .where(eq(memberEntitlement.memberId, memberId))
    .orderBy(memberEntitlement.currentPeriodEnd)

const paymentOf = async (ref: string) =>
  (await db().select().from(memberSupportPayment).where(eq(memberSupportPayment.ref, ref)))[0]

const after = (days: number) => new Date(NOW.getTime() + days * DAY)

describe('POST /api/apoyos/kofi', () => {
  it('da 30 días a la cuenta con ese correo verificado', async () => {
    const { id, email } = await newMember()
    const data = notice({ email: email.toUpperCase() })

    expect((await send(data)).status).toBe(200)

    expect(await rightsOf(id)).toEqual([
      expect.objectContaining({
        source: 'kofi',
        plan: 'apoyo',
        status: 'active',
        end: after(30),
        ref: data.kofi_transaction_id,
      }),
    ])
  })

  it('el código del mensaje gana al correo', async () => {
    const [one, other] = [await newMember(), await newMember()]
    const code = await supportCodeOf(db(), other.id)

    await send(notice({ email: one.email, message: `¡Gracias! ${code.toLowerCase()}` }))

    expect(await rightsOf(one.id)).toEqual([])
    expect(await rightsOf(other.id)).toHaveLength(1)
  })

  it('el mismo aviso dos veces, a la vez o después, da 30 días una sola vez', async () => {
    const { id, email } = await newMember()
    const data = notice({ email })

    const answers = await Promise.all([send(data), send(data)])
    answers.push(await send(data))

    expect(answers.map(({ status }) => status)).toEqual([200, 200, 200])
    expect(await rightsOf(id)).toHaveLength(1)
  })

  it('dos donaciones a la vez suman 60 días', async () => {
    const { id, email } = await newMember()

    await Promise.all([send(notice({ email })), send(notice({ email }))])

    expect((await rightsOf(id)).map(({ end }) => end)).toEqual([after(30), after(60)])
  })

  it.each([
    ['9.99', 60],
    ['10.00', 90],
    ['18.00', 180],
    ['32.00', 365],
    ['36.00', 395],
  ])('con %s euros da %i días, y los apunta en el pago', async (amount, days) => {
    const { id, email } = await newMember()
    const data = notice({ email, amount })
    await send(data)
    expect((await rightsOf(id)).map(({ end }) => end)).toEqual([after(days)])
    expect(await paymentOf(data.kofi_transaction_id as string)).toMatchObject({ days })
  })

  it('se suma al final del Premium que ya tenía', async () => {
    const { id, email } = await newMember()
    await db()
      .insert(memberEntitlement)
      .values([
        {
          memberId: id,
          source: 'manual',
          plan: 'beta',
          status: 'active',
          currentPeriodEnd: after(10),
        },
        {
          memberId: id,
          source: 'manual',
          plan: 'beta',
          status: 'revoked',
          currentPeriodEnd: after(90),
        },
      ])

    await send(notice({ email }))

    expect((await rightsOf(id)).find(({ source }) => source === 'kofi')?.end).toEqual(after(40))
  })

  it('con menos de 4 euros no da ni guarda nada', async () => {
    const { id, email } = await newMember()
    const data = notice({ email, amount: '3.99' })

    expect((await send(data)).status).toBe(200)

    expect(await rightsOf(id)).toEqual([])
    expect(await paymentOf(data.kofi_transaction_id as string)).toBeUndefined()
  })

  it.each([
    ['sin el interruptor de Ko-fi', { KOFI_WEBHOOK_TOKEN: '' }, {}, 404],
    ['con las cuentas apagadas', { MEMBERS_ENABLED: '' }, {}, 404],
    ['con otro token', {}, { verification_token: 'otro' }, 403],
    ['sin token', {}, { verification_token: undefined }, 403],
  ])('%s no cambia nada', async (_, env, change, status) => {
    const { id, email } = await newMember()

    expect((await send(notice({ email, ...change }), { env })).status).toBe(status)

    expect(await rightsOf(id)).toEqual([])
  })

  it('avisa de cada tipo de rechazo como mucho una vez por hora', async () => {
    const wrong = notice({ verification_token: 'otro' })
    // Mucho después que las demás pruebas, que también rechazan.
    await send(wrong, { now: after(500) })
    alerts.length = 0
    await send(wrong, { now: after(501) })
    await send(wrong, { now: after(501) })
    await send('{no es json', { now: after(501) })
    expect(alerts).toEqual([
      'Un aviso de Ko-fi trae otro token: revisa KOFI_WEBHOOK_TOKEN',
      'Un aviso de Ko-fi no se puede leer',
    ])
  })

  it('un cuerpo enorme es un 413', async () => {
    expect((await send(notice({ message: 'x'.repeat(70_000) }))).status).toBe(413)
  })

  it('un cuerpo que no se entiende es un 400', async () => {
    expect((await send('{no es json')).status).toBe(400)
    expect((await send(notice({ amount: 'mucho' }))).status).toBe(400)
  })
})

describe('un apoyo sin cuenta', () => {
  it('espera sin guardar el correo y se da al entrar con ese correo', async () => {
    const { id, email } = await newMember({ verified: false })
    const data = notice({ email })
    const ref = data.kofi_transaction_id as string
    await send(data)
    expect(await rightsOf(id)).toEqual([])
    expect(JSON.stringify(await paymentOf(ref))).not.toContain(email)

    // Sin verificar, el correo no prueba nada.
    await claimSupport(db(), id, { env: ENV, now: after(3) })
    expect(await rightsOf(id)).toEqual([])

    await db().update(member).set({ emailVerified: true }).where(eq(member.id, id))
    await Promise.all([
      claimSupport(db(), id, { env: ENV, now: after(3) }),
      claimSupport(db(), id, { env: ENV, now: after(3) }),
    ])

    expect((await rightsOf(id)).map(({ end }) => end)).toEqual([after(33)])
    expect(await paymentOf(ref)).toMatchObject({ memberId: id, payerName: null })
  })

  it('en otra moneda espera al panel, aunque el correo sea de una cuenta', async () => {
    const { id, email } = await newMember()
    const data = notice({ email, currency: 'GBP' })
    await send(data)
    await claimSupport(db(), id, { env: ENV, now: NOW })
    expect(await rightsOf(id)).toEqual([])

    const waiting = await waitingPayments(db(), ADMIN)
    const found = waiting.find(({ ref }) => ref === data.kofi_transaction_id)
    expect(found).toMatchObject({ source: 'kofi', name: 'Ana', amountCents: 400, currency: 'GBP' })

    await assignPayment(db(), ADMIN, { paymentId: found!.id, email: ` ${email} `, now: NOW })
    expect((await rightsOf(id)).map(({ end }) => end)).toEqual([after(30)])
    await expect(
      assignPayment(db(), ADMIN, { paymentId: found!.id, email, now: NOW }),
    ).rejects.toMatchObject({ code: 'not_found' })
    expect(await rightsOf(id)).toHaveLength(1)
  })

  it('de un pago en otra moneda, el panel elige cuánto da; uno en euros da lo suyo', async () => {
    const { id, email } = await newMember()
    const [pounds, euros] = [
      notice({ currency: 'GBP', amount: '9.00' }),
      notice({ amount: '18.00' }),
    ]
    const assign = async (data: typeof pounds, days?: number) => {
      const { id: paymentId } = (await paymentOf(data.kofi_transaction_id as string))!
      return assignPayment(db(), ADMIN, { paymentId, email, now: NOW, days })
    }
    await send(pounds)
    await send(euros)
    await expect(assign(pounds, 3650)).rejects.toMatchObject({ code: 'invalid' })
    await assign(pounds, 90)
    await assign(euros, 30)
    expect((await rightsOf(id)).map(({ end }) => end)).toEqual([after(90), after(270)])
  })

  it('el panel solo lo usa un administrador, y con una cuenta que exista', async () => {
    await expect(waitingPayments(db(), { role: 'editor' })).rejects.toBeInstanceOf(GrantError)
    const data = notice()
    await send(data)
    const { id } = (await paymentOf(data.kofi_transaction_id as string))!
    const assign = (actor: { role: string } | null, email: string) =>
      assignPayment(db(), actor, { paymentId: id, email, now: NOW })
    const { email } = await newMember()
    await expect(assign(null, email)).rejects.toMatchObject({ code: 'forbidden' })
    await expect(assign(ADMIN, 'nadie@nada.test')).rejects.toMatchObject({ code: 'not_found' })
    expect((await paymentOf(data.kofi_transaction_id as string))!.memberId).toBeNull()
  })

  it('pasados los 90 días ya no se da, aunque nadie lo haya borrado todavía', async () => {
    const { id, email } = await newMember({ verified: false })
    const data = notice({ email })
    await send(data)
    await db().update(member).set({ emailVerified: true }).where(eq(member.id, id))
    const { id: paymentId } = (await paymentOf(data.kofi_transaction_id as string))!

    expect(await claimSupport(db(), id, { env: ENV, now: after(91) })).toBe(0)
    await expect(
      assignPayment(db(), ADMIN, { paymentId, email, now: after(91) }),
    ).rejects.toMatchObject({ code: 'not_found' })
    expect(await rightsOf(id)).toEqual([])
    const shown = async (now: Date) =>
      (await waitingPayments(db(), ADMIN, now)).some((payment) => payment.id === paymentId)
    expect([await shown(after(89)), await shown(after(91))]).toEqual([true, false])
  })

  it('se borra a los 90 días, y uno ya dado se queda', async () => {
    const { id, email } = await newMember()
    const [lost, given] = [notice(), notice({ email })]
    await send(lost)
    await send(given)

    await sweepWaiting(db(), after(89).getTime())
    expect(await paymentOf(lost.kofi_transaction_id as string)).toBeDefined()
    await sweepWaiting(db(), after(91).getTime())

    expect(await paymentOf(lost.kofi_transaction_id as string)).toBeUndefined()
    expect(await paymentOf(given.kofi_transaction_id as string)).toMatchObject({ memberId: id })
  })
})

describe('uno guardado cuando el mínimo era 3,99', () => {
  const old = async (email: string) => {
    const data = notice({ email, amount: '4.00' })
    await send(data)
    const ref = data.kofi_transaction_id as string
    await db()
      .update(memberSupportPayment)
      .set({ amountCents: 399 })
      .where(eq(memberSupportPayment.ref, ref))
    return ref
  }

  it('da 30 días al entrar', async () => {
    const { id, email } = await newMember({ verified: false })
    await old(email)
    await db().update(member).set({ emailVerified: true }).where(eq(member.id, id))
    await claimSupport(db(), id, { env: ENV, now: after(3) })
    expect((await rightsOf(id)).map(({ end }) => end)).toEqual([after(33)])
  })

  it('y desde el panel', async () => {
    const { id, email } = await newMember()
    const payment = await paymentOf(await old(`nadie-${email}`))
    await assignPayment(db(), ADMIN, { paymentId: payment!.id, email, now: NOW })
    expect((await rightsOf(id)).map(({ end }) => end)).toEqual([after(30)])
  })
})

describe('al quitar un apoyo devuelto', () => {
  it('se van los días que le quedaban, aunque haya otro detrás', async () => {
    const { id, email } = await newMember()
    await send(notice({ email }))
    await send(notice({ email }))
    await send(notice({ email }))
    const [first] = await rightsOf(id)

    await revokeEntitlement(db(), ADMIN, { entitlementId: first!.id, now: after(10) })
    // Repetirlo no quita más.
    await revokeEntitlement(db(), ADMIN, { entitlementId: first!.id, now: after(10) })

    const left = (await rightsOf(id)).filter(({ status }) => status === 'active')
    expect(left.map(({ end }) => end)).toEqual([after(40), after(70)])
  })

  it('uno largo a medio usar no se lleva lo que se pagó después', async () => {
    const { id, email } = await newMember()
    await send(notice({ email, amount: '32.00' }))
    await send(notice({ email }), { now: after(300) })
    const [first] = await rightsOf(id)

    await revokeEntitlement(db(), ADMIN, { entitlementId: first!.id, now: after(301) })

    const left = (await rightsOf(id)).filter(({ status }) => status === 'active')
    expect(left.map(({ end }) => end)).toEqual([after(331)])
  })

  it('se van los días que dio cada uno, también los de antes, que no los apuntaban', async () => {
    const { id, email } = await newMember()
    const sent = ['4.00', '32.00', '10.00'].map((amount) => notice({ email, amount }))
    for (const data of sent) await send(data)
    await db()
      .update(memberSupportPayment)
      .set({ days: null })
      .where(eq(memberSupportPayment.ref, sent[0]!.kofi_transaction_id as string))
    const [first, second] = await rightsOf(id)
    const left = async () =>
      (await rightsOf(id)).filter(({ status }) => status === 'active').map(({ end }) => end)
    expect(await left()).toEqual([after(30), after(395), after(485)])

    await revokeEntitlement(db(), ADMIN, { entitlementId: second!.id, now: after(1) })
    expect(await left()).toEqual([after(30), after(120)])
    await revokeEntitlement(db(), ADMIN, { entitlementId: first!.id, now: after(1) })
    // Ya gastó un día del primero.
    expect(await left()).toEqual([after(91)])
  })

  it('uno que se sumó a un Premium del panel, y no a él, conserva sus días', async () => {
    const { id, email } = await newMember()
    await send(notice({ email }))
    await grantPremium(db(), ADMIN, { memberId: id, until: after(200), now: NOW })
    await send(notice({ email }))
    const [first] = await rightsOf(id)

    await revokeEntitlement(db(), ADMIN, { entitlementId: first!.id, now: after(10) })

    expect((await rightsOf(id)).map(({ end }) => end)).toEqual([after(30), after(200), after(230)])
  })

  it('uno que ya terminó no toca los demás, ni uno del panel', async () => {
    const { id, email } = await newMember()
    await send(notice({ email }))
    await grantPremium(db(), ADMIN, { memberId: id, until: after(200), now: NOW })
    const [first] = await rightsOf(id)
    await revokeEntitlement(db(), ADMIN, { entitlementId: first!.id, now: after(10) })
    expect((await rightsOf(id)).map(({ end }) => end)).toContainEqual(after(200))

    const other = await newMember()
    await send(notice({ email: other.email }))
    await send(notice({ email: other.email }))
    const [ended] = await rightsOf(other.id)
    await revokeEntitlement(db(), ADMIN, { entitlementId: ended!.id, now: after(40) })
    expect((await rightsOf(other.id)).map(({ end }) => end)).toEqual([after(30), after(60)])
  })
})

it('si la base falla, contesta 500 y Sentry no recibe los datos de quien donó', async () => {
  const broken = {
    transaction: () => {
      throw Object.assign(new Error('Failed query: params: Ana Secreta'), {
        cause: Object.assign(new Error('x'), { code: '08006' }),
      })
    },
    select: () => ({ from: () => ({ where: async () => [] }) }),
  }
  const response = await handleKofiWebhook(
    new Request('http://localhost:3000/api/apoyos/kofi', {
      method: 'POST',
      body: new URLSearchParams({ data: JSON.stringify(notice({ from_name: 'Ana Secreta' })) }),
    }),
    { db: broken as never, env: ENV, now: () => NOW.getTime() },
  )
  expect(response.status).toBe(500)
  const [error] = captured.splice(0) as Error[]
  expect(error!.message).toContain('08006')
  expect(error!.message).not.toContain('Ana Secreta')
  expect(error!.cause).toBeUndefined()
})

it('entrar da lo que esperaba a esa cuenta', async () => {
  const mail = recordEmails()
  const network = fakeNetwork()
  try {
    const auth = authFor(payload, ENV)
    const email = freshEmail()
    await registerVerified(auth, mail, email)
    const [{ id }] = (await db()
      .select({ id: member.id })
      .from(member)
      .where(eq(member.email, email))) as [{ id: string }]
    members.push(id)
    // Un pago que llegó antes que la cuenta: guardado sin dueño.
    const data = notice({ email: `antes-${email}` })
    await send(data)
    await db()
      .update(memberSupportPayment)
      .set({ payerKey: emailKey(ENV, email) })
      .where(eq(memberSupportPayment.ref, data.kofi_transaction_id as string))

    expect((await signIn(auth, email)).status).toBe(200)

    expect(await rightsOf(id)).toEqual([expect.objectContaining({ source: 'kofi' })])
  } finally {
    mail.stop()
    network.restore()
  }
})

it('el panel puede quitar el Premium de un apoyo devuelto', async () => {
  const { id, email } = await newMember()
  await send(notice({ email }))
  const [right] = await rightsOf(id)

  await revokeEntitlement(db(), ADMIN, { entitlementId: right!.id, now: NOW })

  expect(await rightsOf(id)).toEqual([expect.objectContaining({ status: 'revoked' })])
})

it('«Descargar mis datos» lleva los apoyos y el código', async () => {
  const { id, email } = await newMember()
  const code = await supportCodeOf(db(), id)
  expect(await supportCodeOf(db(), id)).toBe(code)
  const data = notice({ email })
  await send(data)

  const exported = await exportAccountData(db(), id, NOW)

  expect(exported?.support).toEqual({
    code,
    payments: [
      {
        source: 'kofi',
        ref: data.kofi_transaction_id,
        amountCents: 400,
        currency: 'EUR',
        days: 30,
        paidAt: NOW.toISOString(),
      },
    ],
  })
  await db().delete(member).where(eq(member.id, id))
  expect(
    await db()
      .select()
      .from(memberSupportPayment)
      .where(and(eq(memberSupportPayment.ref, data.kofi_transaction_id as string))),
  ).toEqual([])
})
