// Los ajustes de las checklists, en los textos legales (docs/legal/), tal como los escribe la
// migración 20261227_000500_legal_texts_checklist_settings. Congelado con ella, igual que
// ./overlay-settings.ts: parte de lo que publicó esa. Una fila nueva en cada tabla, detrás de la de
// «Encima del juego». Sin fecha publicada: depende de cuándo salió lo anterior.
import { OVERLAY_SETTINGS_TEXTS } from './overlay-settings'
import { tableHash } from './plan'
import type { LegalPage, LegalTexts } from './types'

const AFTER = 'ta-encima-ajustes'

/** La tabla que publicó ./overlay-settings.ts con una fila más. */
function pageWith(slug: string, section: string, row: readonly string[]): LegalPage {
  const published = OVERLAY_SETTINGS_TEXTS.pages
    .find((page) => page.slug === slug)!
    .tables.find((table) => table.section === section)!.after
  const at = published.findIndex((old) => old[0]?.startsWith(AFTER))
  if (at < 0) throw new Error(`No hay una fila «${AFTER}» en «${section}»`)
  const after = [...published.slice(0, at + 1), row, ...published.slice(at + 1)]
  return { slug, paragraphs: [], tables: [{ section, before: tableHash(published), after }] }
}

const KEY = 'ta-web:checklist-settings'
const HOW =
  'cómo quieres usar las checklists (qué paso se abre, qué se enseña en la lista y en cada paso, y el tamaño de la letra)'

export const CHECKLIST_SETTINGS_TEXTS: LegalTexts = {
  pages: [
    pageWith('politica-de-privacidad', '8. Cookies y almacenamiento del navegador', [
      KEY,
      'Almacenamiento local, solo si cambias los ajustes de una checklist',
      `Recordar ${HOW}`,
      'Hasta que cierras sesión',
    ]),
    pageWith('politica-de-cookies', 'Almacenamiento del navegador', [
      KEY,
      `Solo si cambias los ajustes de una checklist. Recuerda ${HOW}. No te identifica`,
      'Hasta que cierras sesión',
    ]),
  ],
}
