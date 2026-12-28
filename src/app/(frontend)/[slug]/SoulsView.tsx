import { ChecklistHeader } from '@/components/checklist/ChecklistHeader'
import { eggStyle } from '@/components/checklist/egg-style'
import { ProgressDialogs } from '@/components/checklist/ProgressDialogs'
import { pageStrings as p } from '@/components/checklist/page-strings'
import { SoulsIntro, SoulsList, SoulsStrip, SoulsTools } from '@/components/checklist/SoulsParts'
import { SoulsIsland } from '@/components/checklist/SoulsIsland'
import { Ambience } from '@/components/site/Ambience'
import { checklistAmbience } from '@/components/site/ambience-data'
import { Breadcrumb } from '@/components/site/Breadcrumb'
import { pageSection } from '@/components/site/nav'
import type { ChecklistData } from '@/lib/checklists/page'
import { soulsView } from '@/lib/checklists/souls'
import { soulsStrings as o } from '@/lib/checklists/strings'

import { LivePreviewRefresh } from './LivePreviewRefresh'

// checklist.css va dentro de achievement.css: una hoja menos en /<slug>.
import '@/components/achievement/achievement.css'

/** Lo que pinta una checklist de almas, la página y /api/regiones. */
export function soulsPageView(data: ChecklistData) {
  return soulsView({
    checklist: data.checklist,
    stages: data.souls?.stages ?? [],
    monsters: data.souls?.monsters ?? {},
    subareas: data.souls?.subareas ?? {},
    dungeons: data.souls?.dungeons ?? [],
    siteUrl: data.siteUrl,
  })
}

/**
 * Una checklist de almas (el Ocre, «La eterna cosecha»): las migas, la cabecera con el huevo,
 * los avisos de Torre y la ventana con el progreso, las herramientas (agrupar por etapa o por
 * región, el tipo, el buscador y el menú «⋯») y las almas. Todo se pinta en el servidor, por
 * etapa; la isla marca, agrupa por región (con Premium la pide a /api/regiones), filtra y guarda
 * (souls-ui.ts).
 */
export function SoulsView({ data, preview }: { data: ChecklistData; preview: boolean }) {
  const view = soulsPageView(data)
  return (
    <div className="[--color-section:var(--color-sec-checklists)]" style={eggStyle(view.color)}>
      {/* Dentro, para que herede el color del Dofus (--egg). */}
      <Ambience fx={checklistAmbience(data.checklist.ambience)} />
      <main id="contenido" className="ck sl" {...pageSection('checklists')}>
        <Breadcrumb {...view.breadcrumb} />
        <ChecklistHeader view={view} />
        <SoulsIntro view={view} />
        {/* La vista por región es de Premium: solo la vista previa del panel la trae en el HTML. */}
        <section
          className="ck-win sl-win"
          aria-label={o.listLabel}
          data-sl-regions={preview ? '' : undefined}
        >
          <SoulsStrip view={view} />
          <SoulsTools view={view} />
          <SoulsList view={view} regions={preview} />
        </section>
      </main>
      <ProgressDialogs resets={[['souls', p.resetSouls]]} />
      <SoulsIsland data={view.island} />
      {preview && <LivePreviewRefresh />}
    </div>
  )
}
