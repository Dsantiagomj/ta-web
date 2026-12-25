import * as Sentry from '@sentry/nextjs'
import { headers } from 'next/headers'
import { redirect, unstable_rethrow } from 'next/navigation'

import { loadChecklists } from '@/app/(frontend)/site-data'
import { accountTabMetadata } from '@/components/members/account-tab-metadata'
import { Resumen, type SummaryArt } from '@/components/members/resumen/Resumen'
import { readPlaces } from '@/lib/board/places-cache'
import { targetKey } from '@/lib/board/places'
import { entrarHref } from '@/lib/members/client/next-path'
import { requireMember } from '@/lib/members/require-member'
import { readMemberSummary, type MemberSummary } from '@/lib/members/summary'
import { getViewer, memberDb } from '@/lib/members/viewer'
import { readTradeSoulViews } from '@/lib/trades/souls-cache'

export const dynamic = 'force-dynamic'

export const metadata = accountTabMetadata('/cuenta')

/** Una imagen que no se puede leer no tumba la página: su fila lleva el icono y el fallo va a Sentry. */
async function orNoImage<T>(read: Promise<T>): Promise<T | null> {
  try {
    return await read
  } catch (error) {
    unstable_rethrow(error)
    console.error(error)
    Sentry.captureException(error, { tags: { area: 'resumen' } })
    return null
  }
}

/** Lo publicado que ponen imagen a las filas; de cada parte, solo si hay algo suyo. */
async function artOf({ board, trades, groups }: MemberSummary): Promise<SummaryArt> {
  const [places, catalog, checklists] = await Promise.all([
    board?.posts.length ? orNoImage(readPlaces()) : null,
    trades?.trades.length ? orNoImage(readTradeSoulViews()) : null,
    groups.length > 0 ? orNoImage(loadChecklists()) : null,
  ])
  return {
    targets: new Map(
      (board?.posts ?? []).flatMap(({ target }) => {
        const key = targetKey(target.kind, target.ref)
        const image = places?.targets[key]?.image
        return image ? [[key, image] as const] : []
      }),
    ),
    souls: new Map(
      (catalog?.souls ?? []).flatMap(({ id, image }) => (image ? [[id, image] as const] : [])),
    ),
    checklists: new Map(
      (checklists ?? []).flatMap(({ slug, egg }) => (egg ? [[slug, egg] as const] : [])),
    ),
  }
}

// «Resumen» (DESIGN.md, `/cuenta`): todo se lee aquí, en el servidor, y no baja JavaScript.
export default async function CuentaPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>
}) {
  const { error } = await searchParams
  // Vincular una cuenta volvía aquí cuando aquí estaba Perfil: el motivo se lee allí.
  if (error) redirect(`/cuenta/perfil?${new URLSearchParams({ error: String(error) })}`)
  const account = await requireMember('/cuenta')
  const viewer = await getViewer(await headers())
  if (!viewer.signedIn) redirect(entrarHref('/cuenta'))
  const now = new Date()
  const summary = await readMemberSummary(await memberDb(), viewer, now)
  return (
    <Resumen
      summary={summary}
      art={await artOf(summary)}
      premium={viewer.premium}
      profiles={account.profiles.map((profile) => profile.id)}
      now={now.getTime()}
    />
  )
}
