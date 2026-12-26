import { contentDate } from '@/lib/content-date/format'
import { ChecklistIsland } from '@/components/checklist/ChecklistIsland'
import { ChecklistHeader } from '@/components/checklist/ChecklistHeader'
import { ChecklistTabs } from '@/components/checklist/ChecklistTabs'
import { eggStyle } from '@/components/checklist/egg-style'
import { Prerequisites } from '@/components/checklist/Prerequisites'
import { ProgressDialogs } from '@/components/checklist/ProgressDialogs'
import { ProgressStrip } from '@/components/checklist/ProgressStrip'
import { StepDetail } from '@/components/checklist/StepDetail'
import { StepList } from '@/components/checklist/StepList'
import { StepPlaceholder } from '@/components/checklist/StepPlaceholder'
import { StepSheet } from '@/components/checklist/StepSheet'
import { TotalsPlaceholder } from '@/components/checklist/Totals'
import { earlyPickScript } from '@/components/checklist/early-pick'
import { earlySettingsScript } from '@/components/checklist/early-settings'
import { PageEnhancements } from '@/components/game/PageEnhancements'
import { Ambience } from '@/components/site/Ambience'
import { checklistAmbience } from '@/components/site/ambience-data'
import { Breadcrumb } from '@/components/site/Breadcrumb'
import { pageSection } from '@/components/site/nav'
import { checklistView, type ChecklistData } from '@/lib/checklists/page'
import { contentStamp } from '@/lib/checklists/stamp'
import { stepPagePath } from '@/lib/checklists/step-url'
import { checklistPageStrings as s } from '@/lib/checklists/strings'
import { deployedCommit } from '@/lib/deploy/commit'

import type { PageDetails } from './checklist-data'
import { LivePreviewRefresh } from './LivePreviewRefresh'

// checklist.css va dentro de achievement.css: una hoja menos en /<slug>.
import '@/components/achievement/achievement.css'

/**
 * La checklist de un Dofus (prototipo A, tmp/mockups/checklist-a): las migas, la cabecera
 * con el huevo y la ventana con sus tres partes: el Diario (la lista de pasos y, al lado, el
 * paso abierto; en el móvil se abre en una hoja), Prerrequisitos y Objetos. Todo se pinta en
 * el servidor, pero la página solo lleva el primer paso: con todos pesaba más de 10 MB en las
 * largas (SA-55). Los demás, y Objetos, los pide la isla al abrirlos (api/pasos, api/objetos) o,
 * sin JavaScript, son una página cada uno (/<slug>/paso/<n>, /<slug>/objetos). Si no se pudieron
 * leer los detalles, el primero tampoco va: la isla lo pide como los demás y, si vuelve a fallar,
 * lo dice en su sitio con «Reintentar».
 *
 * Dos islas: la de la checklist (pestañas, elegir paso, buscar y el progreso guardado en el
 * navegador) y la de las guías (copiar nombres y coordenadas).
 */
export function ChecklistView({
  data,
  details,
  preview,
}: {
  data: ChecklistData
  /** Quién da cada misión y dónde está cada objetivo. */
  details: PageDetails
  preview: boolean
}) {
  const view = checklistView(data)
  const failed = details === 'failed'
  const [first] = view.steps
  const stamp = contentStamp(deployedCommit(process.env), view.steps, details)
  return (
    <div className="[--color-section:var(--color-sec-checklists)]" style={eggStyle(view.color)}>
      {first && <script dangerouslySetInnerHTML={{ __html: earlySettingsScript(first.stepId) }} />}
      {/* Dentro, para que herede el color del Dofus (--egg). */}
      <Ambience fx={checklistAmbience(data.checklist.ambience)} />
      <main id="contenido" className="ck" {...pageSection('checklists')}>
        <Breadcrumb {...view.breadcrumb} />
        <ChecklistHeader view={view} updated={contentDate(data.checklist).modified} />
        <section className="ck-win" aria-label={s.windowLabel}>
          <ProgressStrip view={view} />
          <ChecklistTabs view={view} />
          <div className="ck-panel" id="ck-p-diario" data-panel="diario" data-active="">
            <h2 className="sr-only">{s.tabs.diary}</h2>
            <div className="ck-diary">
              <StepList steps={view.steps} slug={view.slug} onPage={failed ? null : 1} />
              <div className="ck-detail" data-ck-pane data-board-checklist={view.slug}>
                {first && !failed && (
                  <StepDetail
                    step={first}
                    last={view.steps.length}
                    details={details}
                    hrefOf={(n) => stepPagePath(view.slug, n)}
                  />
                )}
                <StepPlaceholder open={failed} />
              </div>
            </div>
          </div>
          {view.prerequisites.shown && (
            <div className="ck-panel" id="ck-p-pre" data-panel="pre">
              <Prerequisites view={view} />
            </div>
          )}
          {view.totalsCount > 0 && (
            <div className="ck-panel" id="ck-p-obj" data-panel="obj">
              <TotalsPlaceholder slug={view.slug} />
            </div>
          )}
        </section>
        <p className="ck-credit">{s.credit}</p>
      </main>
      <StepSheet />
      <ProgressDialogs />
      <script dangerouslySetInnerHTML={{ __html: earlyPickScript }} />
      <ChecklistIsland data={{ ...view.island, stamp }} />
      <PageEnhancements />
      {preview && <LivePreviewRefresh />}
    </div>
  )
}
