import { contentDate } from '@/lib/content-date/format'
import {
  AchievementCountsFor,
  AchievementHeader,
  AchievementNav,
  AchievementObjectives,
  AchievementQuests,
  AchievementSheet,
  hasSheet,
} from '@/components/achievement/AchievementParts'
import { GuideRichText } from '@/components/game/GuideRichText'
import { PageEnhancements } from '@/components/game/PageEnhancements'
import { ZoneBackground } from '@/components/game/ZoneBackground'
import { Breadcrumb } from '@/components/site/Breadcrumb'
import { pageSection } from '@/components/site/nav'
import { achievementPageView, type AchievementPageData } from '@/lib/achievements/page'
import type { RichTextState } from '@/lib/guides/page'

import { LivePreviewRefresh } from './LivePreviewRefresh'

/**
 * La página de un logro (DESIGN.md, Achievement page): las migas, la cabecera con el icono,
 * la ficha (Prerrequisitos, «Necesitarás en total» y Recompensas) y, en logro__body, la
 * entrada de Torre, las misiones en orden (o, sin misiones, lo que pide el logro), el cierre, «Cuenta para» y el logro anterior y el
 * siguiente. En el escritorio la ficha es una columna a la derecha y las misiones van justo
 * debajo del título (logro--sheet); en el móvil, la ficha va entre la cabecera y lo demás.
 * La única isla es la de la guía, para la bolsa de recompensas y la ficha abierta desde
 * 64rem; la de la vista previa, solo en /vista-previa/<slug>.
 */
export function AchievementView({
  data,
  preview,
}: {
  data: AchievementPageData
  preview: boolean
}) {
  const view = achievementPageView(data)
  const { intro, outro } = data.page as {
    intro?: RichTextState | null
    outro?: RichTextState | null
  }
  return (
    <div className="[--color-section:var(--color-sec-logros)]">
      {data.zoneBackground && <ZoneBackground image={data.zoneBackground} />}
      <main
        id="contenido"
        className={hasSheet(view.facts, view.needs, view.paths) ? 'logro logro--sheet' : 'logro'}
        {...pageSection('misiones')}
      >
        <article className="logro__main">
          <Breadcrumb {...view.breadcrumb} />
          <AchievementHeader
            title={view.title}
            icon={view.icon}
            meta={view.meta}
            updated={contentDate(data.page).modified}
          />
          <AchievementSheet facts={view.facts} needs={view.needs} paths={view.paths} />
          <div className="logro__body">
            {intro && (
              <div className="logro__prose guide-body">
                <GuideRichText content={intro} />
              </div>
            )}
            {(view.quests.length > 0 || view.paths.length > 0) && (
              <AchievementQuests quests={view.quests} paths={view.paths} />
            )}
            {/* Un logro sin misiones (Alineamiento): lo que pide, en su lugar. */}
            {view.objectives && <AchievementObjectives objectives={view.objectives} />}
            {outro && (
              <div className="logro__prose guide-body">
                <GuideRichText content={outro} />
              </div>
            )}
            <AchievementCountsFor countsFor={view.countsFor} />
            {view.group && (
              <AchievementNav group={view.group.name} previous={view.previous} next={view.next} />
            )}
          </div>
        </article>
      </main>
      <PageEnhancements />
      {preview && <LivePreviewRefresh />}
    </div>
  )
}
