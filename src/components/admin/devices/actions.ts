'use server'

// Acciones de servidor de «Cuentas por dispositivo». Como las de «Premium de la beta»: el
// usuario del panel sale de la cookie de Payload en cada llamada y device-report.ts vuelve a
// exigir que sea administrador.
import config from '@payload-config'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

import { blockMember, unblockMember } from '@/lib/members/device-report'
import { GrantError } from '@/lib/members/grants'

import { DEVICES_PATH } from './path'

type Notice = 'blocked' | 'unblocked' | 'forbidden' | 'not_found'

const memberIdOf = (data: FormData) => {
  const value = data.get('memberId')
  return typeof value === 'string' ? value : ''
}

function back(adminRoute: string, notice: Notice): never {
  redirect(`${adminRoute}${DEVICES_PATH}?notice=${notice}`)
}

async function run(
  data: FormData,
  change: typeof blockMember,
  done: 'blocked' | 'unblocked',
): Promise<void> {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  const adminRoute = payload.config.routes.admin
  try {
    await change(payload.db.drizzle, user, { memberId: memberIdOf(data) })
  } catch (error) {
    if (error instanceof GrantError && (error.code === 'forbidden' || error.code === 'not_found')) {
      back(adminRoute, error.code)
    }
    throw error
  }
  back(adminRoute, done)
}

export async function blockMemberAction(data: FormData): Promise<void> {
  await run(data, blockMember, 'blocked')
}

export async function unblockMemberAction(data: FormData): Promise<void> {
  await run(data, unblockMember, 'unblocked')
}
