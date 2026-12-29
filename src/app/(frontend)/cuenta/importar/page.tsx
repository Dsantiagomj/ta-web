import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import '@/components/dofus-import/dofus-import.css'
import { HowTo } from '@/components/dofus-import/HowTo'
import { importStrings as s } from '@/components/dofus-import/import-strings'
import { MemberImporter } from '@/components/dofus-import/MemberImporter'
import { WorldMap } from '@/components/dofus-import/world/WorldMap'
import { PremiumLock } from '@/components/members/premium/PremiumLock'
import { readReadingData } from '@/lib/dofus-import/queries'
import { hasCharacter, importHref, welcomeHref } from '@/lib/members/client/character'
import { safeNextPath } from '@/lib/members/client/next-path'
import { requireMember } from '@/lib/members/require-member'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: s.title }

type Param = string | string[] | undefined
type Props = { searchParams: Promise<{ personaje?: Param; next?: Param }> }
const one = (value: Param) => (Array.isArray(value) ? value[0] : value)

/**
 * «Importar desde Dofus» (DESIGN.md, Dofus import): las misiones hechas, desde capturas del juego
 * que se leen en el navegador. Con Premium, el catálogo con el que se leen va en la página y lo
 * usa la isla; sin él, ni uno ni otra viajan: el mapa dormido, el candado y cómo funciona. `personaje` es el que se
 * acaba de crear; `next`, a dónde seguir al terminar.
 */
export default async function ImportarPage({ searchParams }: Props) {
  const params = await searchParams
  const chosen = one(params.personaje)
  const next = safeNextPath(one(params.next), '') || undefined
  const account = await requireMember(importHref(chosen, next))
  if (!hasCharacter(account.profiles)) redirect(welcomeHref(importHref(undefined, next)))
  const data = account.premium ? await readReadingData() : null
  const head = (
    <>
      <a className="imp-back" href={next ?? '/cuenta/personaje'}>
        {next ? s.later : s.back}
      </a>
      <h1 className="mb-title">{s.title}</h1>
    </>
  )
  return (
    <main id="contenido">
      {data ? (
        <MemberImporter
          head={head}
          data={data}
          characters={account.profiles.filter((profile) => !profile.readOnly)}
          chosen={chosen}
          next={next}
        />
      ) : (
        <div className="imp" data-phase="start">
          <section className="imp-scene" aria-label={s.title}>
            <div className="imp-side">
              {head}
              <div className="imp-side__in">
                <p className="mb-lead">{s.lead}</p>
                <PremiumLock variant="slot">{s.lock}</PremiumLock>
              </div>
            </div>
            <WorldMap
              phase="start"
              states={[]}
              aim={null}
              player={account.profiles.find(({ id }) => id === chosen) ?? account.profiles[0]!}
            />
          </section>
          <HowTo />
        </div>
      )}
    </main>
  )
}
