import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { eggStyle, StepDetail } from '@/components/checklist/ChecklistParts'
import { StepPageRedirect } from '@/components/checklist/StepPageRedirect'
import { Breadcrumb } from '@/components/site/Breadcrumb'
import { pageSection } from '@/components/site/nav'
import { stepBreadcrumb } from '@/lib/checklists/page'
import { stepNumber, stepPagePath } from '@/lib/checklists/step-url'
import { checklistPageStrings as s } from '@/lib/checklists/strings'
import { SITE_URL } from '@/lib/site/origin'

import { loadChecklistStep } from '../../checklist-step'
import { redirectOrNotFound } from '../../redirect-data'
import { publishedSource } from '../../slug-source'

type Props = { params: Promise<{ slug: string; n: string }> }

// /<slug>/paso/<n>: un paso de una checklist en su página, para quien navega sin JavaScript. Con
// ella, lleva a /<slug>#paso-<n>, donde la isla lo abre al lado de la lista. Sin indexar y con la
// canónica en la checklist: son cientos de páginas cortas que competirían con las guías de misión.
// Por petición, como /compacto: no deja una entrada guardada por cada paso; la lectura sí va en
// caché.
export const dynamic = 'force-dynamic'

const load = async ({ params }: Props) => {
  const { slug, n: raw } = await params
  const n = stepNumber(raw)
  const found = n && (await loadChecklistStep(slug, publishedSource, (step) => step.n === n))
  return { slug, found: found || null }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug, found } = await load(props)
  if (!found) return {}
  return {
    title: `${s.stepPrefix(found.step.n)}${found.step.label} · ${found.view.title}`,
    alternates: { canonical: `/${slug}` },
    robots: { index: false, follow: true },
  }
}

export default async function ChecklistStepPage(props: Props) {
  const { slug, found } = await load(props)
  if (!found) {
    // La checklist cambió de dirección: a la nueva. Si existe, es que no tiene ese paso.
    if (await publishedSource.checklist(slug)) notFound()
    return redirectOrNotFound(slug)
  }
  const { view, step, last, details } = found
  return (
    <div className="[--color-section:var(--color-sec-checklists)]" style={eggStyle(view.color)}>
      <main id="contenido" className="ck ck-solo" {...pageSection('dofus')}>
        <Breadcrumb {...stepBreadcrumb(view, step, SITE_URL)} />
        <h1 className="ck-head__t ck-solo__t">{view.title}</h1>
        <section className="ck-win" aria-label={s.windowLabel}>
          <StepDetail
            step={step}
            last={last}
            details={details}
            hrefOf={(n) => stepPagePath(slug, n)}
          />
        </section>
        <p className="ck-credit">{s.credit}</p>
      </main>
      <StepPageRedirect to={`/${slug}#paso-${step.n}`} />
    </div>
  )
}
