import * as Sentry from '@sentry/nextjs'
import { redirect, unstable_rethrow } from 'next/navigation'

import { loadChecklists } from '@/app/(frontend)/site-data'
import { accountTabMetadata } from '@/components/members/account-tab-metadata'
import { Adventures } from '@/components/members/resumen/Adventures'
import { Resumen } from '@/components/members/resumen/Resumen'
import { storiesOf } from '@/components/members/resumen/stories'
import { readPublishedModels } from '@/endpoints/checklist-poster-progress'
import { readAdventures } from '@/lib/members/adventures'
import { entrarHref } from '@/lib/members/client/next-path'
import { currentViewer, requireMember } from '@/lib/members/require-member'
import { readMemberSummary } from '@/lib/members/summary'
import { memberDb } from '@/lib/members/viewer'
import { sitePayload } from '@/lib/site/cached-read'

export const dynamic = 'force-dynamic'

export const metadata = accountTabMetadata('/cuenta')

/** Lo que no se puede leer no tumba la página: el fallo va a Sentry y su parte se las arregla. */
async function orNull<T>(read: Promise<T>): Promise<T | null> {
  try {
    return await read
  } catch (error) {
    unstable_rethrow(error)
    console.error(error)
    Sentry.captureException(error, { tags: { area: 'resumen' } })
    return null
  }
}

// «Resumen» (DESIGN.md, `/cuenta`): todo se lee aquí, en el servidor. Las aventuras son las del
// principal; con quién se juega solo lo sabe el navegador, que pide las de otro si hace falta.
export default async function CuentaPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>
}) {
  const { error } = await searchParams
  // Vincular una cuenta volvía aquí cuando aquí estaba Perfil: el motivo se lee allí.
  if (error) redirect(`/cuenta/perfil?${new URLSearchParams({ error: String(error) })}`)
  const account = await requireMember('/cuenta')
  const viewer = await currentViewer()
  if (!viewer.signedIn) redirect(entrarHref('/cuenta'))
  const now = new Date()
  const db = await memberDb()
  const { premium } = viewer
  const { profiles } = account
  const main = profiles[0]
  const [summary, checklists, adventures] = await Promise.all([
    readMemberSummary(db, viewer, now),
    orNull(loadChecklists()),
    main
      ? orNull(
          readAdventures(db, main.id, viewer, async () => readPublishedModels(await sitePayload())),
        )
      : null,
  ])
  return (
    <Resumen
      summary={summary}
      premium={premium}
      profiles={profiles.map((profile) => profile.id)}
      now={now.getTime()}
    >
      <Adventures
        // El personaje provisional aún no tiene nombre de verdad.
        people={profiles.map(({ id, name, breedId }) => ({ id, name: breedId ? name : null }))}
        stories={storiesOf(checklists ?? [])}
        known={main && adventures ? { profile: main.id, list: adventures } : null}
      />
    </Resumen>
  )
}
