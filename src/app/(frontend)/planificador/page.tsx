import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { loadSiteSettings } from '@/app/(frontend)/site-data'
// Las filas, el círculo de hecha y los títulos de lista son los de las guías de logro y de
// Dofus (achievement.css, game.css): la página los carga, porque no pasa por /<slug>.
import '@/components/achievement/achievement.css'
import '@/components/game/game.css'
import '@/components/members/members.css'
import { PremiumLock } from '@/components/members/premium/PremiumLock'
import { MemberPlanner } from '@/components/planner/MemberPlanner'
import { PlannerCards } from '@/components/planner/PlannerCards'
import '@/components/planner/planner.css'
import { SampleRoute } from '@/components/planner/SampleRoute'
import { pageSection } from '@/components/site/nav'
import { placeSeo } from '@/components/site/place-seo'
import { cachedList } from '@/lib/site/cached-read'
import { DOFUS_GUIDES_TAG } from '@/lib/dofus-guides/cache'
import { dofusIndexView } from '@/lib/dofus-guides/index-view'
import { readDofusList } from '@/lib/dofus-guides/queries'
import { membersEnabled } from '@/lib/members/flags'
import { currentAccount } from '@/lib/members/require-member'
import { PLANNER_HREF, plannerStrings as s } from '@/lib/planner/client/strings'
import { readPlannerData } from '@/lib/planner/queries'
import { placeMetadata } from '@/lib/site-copy/metadata'

// Planificador de Dofus (PREM-10; DESIGN.md, Dofus planner): por petición y 404 con las
// cuentas apagadas. Quien tiene Premium vigente recibe los datos de la ruta en la propia
// página (los decide el servidor, como /api/planificador) y la isla los pinta; los demás (sin
// sesión, gratis o con el Premium terminado) ven las mismas tarjetas inertes, el candado y una
// ruta de ejemplo escrita a mano (AU-34), y ni los datos ni la isla viajan en su respuesta.
export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  return placeMetadata(PLANNER_HREF, placeSeo.planificador, await loadSiteSettings(), process.env)
}

// Las tarjetas de las guías publicadas, con la etiqueta de las guías de Dofus.
const readCards = cachedList('planner-cards', [DOFUS_GUIDES_TAG], async (payload) => {
  const view = dofusIndexView(await readDofusList(payload))
  return view.cards.filter((card) => card.href)
})

export default async function PlannerPage() {
  if (!membersEnabled(process.env)) notFound()
  const account = await currentAccount()
  const premium = account.signedIn && account.premium
  // La isla solo pasa lo tocado antes de conocer al personaje a uno de esta cuenta.
  const characters = account.signedIn ? account.profiles.map((profile) => profile.id) : []
  const [cards, data] = await Promise.all([readCards(), premium ? readPlannerData() : null])
  return (
    <main id="contenido" className="dg-index plan" data-plan-root="" {...pageSection('comunidad')}>
      <header className="dg-hero">
        <p className="dg-eyebrow">{s.eyebrow}</p>
        <h1 className="dg-h1">{s.title}</h1>
        <div className="dg-lead">
          <p>{s.lead}</p>
        </div>
      </header>
      <div className={premium ? undefined : 'plan-locked'}>
        {!premium && <SampleRoute />}
        <section className="plan-pick" aria-labelledby="plan-pick-h">
          <div className="plan-sec">
            <h2 className="lq__h" id="plan-pick-h">
              {s.pick.title}
            </h2>
            {premium && <p className="plan-who" data-plan-who="" hidden />}
          </div>
          {/* Sin Premium las tarjetas parecen elegibles y no lo son: el candado que lo explica va
              antes de ellas (UX-15). */}
          {premium ? (
            <p className="plan-hint">{s.pick.hint}</p>
          ) : (
            <PremiumLock>{s.lock}</PremiumLock>
          )}
          <PlannerCards cards={cards} locked={!premium} />
        </section>
      </div>
      {data && (
        <section className="plan-route" aria-labelledby="plan-route-h">
          <div className="plan-sec">
            {/* Las pestañas de la isla («Tu ruta», «Lista de compras») hacen de título. */}
            <h2 className="plan-sr" id="plan-route-h">
              {s.route.title}
            </h2>
          </div>
          <MemberPlanner data={data} characters={characters} />
        </section>
      )}
    </main>
  )
}
