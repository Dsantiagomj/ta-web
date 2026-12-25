import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { eggStyle } from '@/components/checklist/egg-style'
import { Totals } from '@/components/checklist/Totals'
import { StepPageRedirect } from '@/components/checklist/StepPageRedirect'
import { Breadcrumb } from '@/components/site/Breadcrumb'
import { pageSection } from '@/components/site/nav'
import { totalsBreadcrumb } from '@/lib/checklists/page'
import { checklistPageStrings as s } from '@/lib/checklists/strings'
import { SITE_URL } from '@/lib/site/origin'

import { loadChecklistView } from '../checklist-step'
import { redirectOrNotFound } from '../redirect-data'
import { publishedSource } from '../slug-source'

// checklist.css va dentro de achievement.css: una hoja menos en /<slug>.
import '@/components/achievement/achievement.css'

type Props = { params: Promise<{ slug: string }> }

// /<slug>/objetos: los objetos que piden los pasos de una checklist, para quien navega sin
// JavaScript. Con ella, lleva a su pestaña. Sin indexar, con la canónica en la checklist y por
// petición, por lo mismo que la página de un paso (paso/[n]/page.tsx).
export const dynamic = 'force-dynamic'

// Una vez por petición: lo piden los metadatos y la página.
const loadView = cache((slug: string) => loadChecklistView(slug, publishedSource))

const load = async ({ params }: Props) => {
  const { slug } = await params
  return { slug, view: await loadView(slug) }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug, view } = await load(props)
  if (!view?.totalsCount) return {}
  return {
    title: `${s.tabs.items} · ${view.title}`,
    alternates: { canonical: `/${slug}` },
    robots: { index: false, follow: true },
  }
}

export default async function ChecklistTotalsPage(props: Props) {
  const { slug, view } = await load(props)
  if (!view?.totalsCount) {
    // La checklist cambió de dirección: a la nueva. Si existe, es que no pide objetos.
    if (await publishedSource.checklist(slug)) notFound()
    return redirectOrNotFound(slug)
  }
  return (
    <div className="[--color-section:var(--color-sec-checklists)]" style={eggStyle(view.color)}>
      <main id="contenido" className="ck ck-solo" {...pageSection('checklists')}>
        <Breadcrumb {...totalsBreadcrumb(view, SITE_URL)} />
        <h1 className="ck-head__t ck-solo__t">{view.title}</h1>
        <section className="ck-win" aria-label={s.windowLabel}>
          <Totals view={view} />
        </section>
        <p className="ck-credit">{s.credit}</p>
      </main>
      <StepPageRedirect to={`/${slug}#ck-p-obj`} />
    </div>
  )
}
