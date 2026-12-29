import { pageSection } from '@/components/site/nav'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ChecklistEntry, ChecklistTeaser } from '@/lib/checklists/list'
import type { ChecklistRoutes } from '@/lib/checklists/routes'
import { checklistIndexStrings as s } from '@/lib/checklists/strings'
import { indexTextDefaults, type IndexTexts } from '@/lib/site-copy/defaults'

import { ChecklistsIsland } from './ChecklistsIsland'
import { Windows } from './windows/Windows'

import './checklists-index.css'

/**
 * El índice de las checklists (DESIGN.md, Checklists index): el título y las checklists como
 * ventanales a su sitio del juego, con la «???» al final si Torre la tiene encendida. Sin ninguna
 * checklist, un aviso en vez de las ventanas.
 */
export function ChecklistsIndex({
  entries,
  routes,
  teaser,
  texts = indexTextDefaults.checklists,
}: {
  entries: ChecklistEntry[]
  routes?: ChecklistRoutes
  teaser: ChecklistTeaser | null
  /** El título, la entradilla y el aviso sin checklists, de «Portada e índices». */
  texts?: IndexTexts['checklists']
}) {
  return (
    <main id="contenido" className="ck-index" {...pageSection('checklists')}>
      <header className="ck-hero">
        <h1 className="ck-h1">{texts.title}</h1>
        <p className="ck-lead">
          {texts.lead} <span className="ck-guest">{s.guest}</span>
        </p>
      </header>
      {entries.length ? (
        <>
          <Windows entries={entries} routes={routes} teaser={teaser} />
          <ChecklistsIsland />
        </>
      ) : (
        <EmptyState boxed>{texts.empty}</EmptyState>
      )}
    </main>
  )
}
