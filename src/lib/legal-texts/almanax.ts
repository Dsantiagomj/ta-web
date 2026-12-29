// La lista de ofrendas del Almanax, en los textos legales (docs/legal/), tal como la escribe la
// migración 20261229_120000_legal_texts_almanax. Congelado con ella, igual que
// ./checklist-settings-row.ts: parte de lo que publicó esa. Una fila nueva en cada tabla, detrás de
// la de los ajustes de las checklists. Sin fecha publicada: depende de cuándo salió lo anterior.
import { CHECKLIST_SETTINGS_ROW_TEXTS } from './checklist-settings-row'
import { tableHash } from './plan'
import type { LegalPage, LegalTexts } from './types'

const AFTER = 'ta-web:checklist-settings'

/** La tabla que publicó ./checklist-settings-row.ts con una fila más. */
function pageWith(slug: string, section: string, row: readonly string[]): LegalPage {
  const published = CHECKLIST_SETTINGS_ROW_TEXTS.pages
    .find((page) => page.slug === slug)!
    .tables.find((table) => table.section === section)!.after
  const at = published.findIndex((old) => old[0] === AFTER)
  if (at < 0) throw new Error(`No hay una fila «${AFTER}» en «${section}»`)
  const after = [...published.slice(0, at + 1), row, ...published.slice(at + 1)]
  return { slug, paragraphs: [], tables: [{ section, before: tableHash(published), after }] }
}

const KEY = 'ta-web:almanax'
const WHAT =
  'tu lista de ofrendas del Almanax: los días que eliges, el servidor y cuántas ofrendas haces'
const UNTIL = 'Hasta que cierras sesión'

export const ALMANAX_TEXTS: LegalTexts = {
  pages: [
    pageWith('politica-de-privacidad', '8. Cookies y almacenamiento del navegador', [
      KEY,
      'Almacenamiento local, solo si tienes Premium y cambias tu lista de ofrendas del Almanax',
      `Recordar ${WHAT}`,
      UNTIL,
    ]),
    pageWith('politica-de-cookies', 'Almacenamiento del navegador', [
      KEY,
      `Solo con Premium, si cambias tu lista de ofrendas del Almanax. Recuerda ${WHAT}. No te identifica`,
      UNTIL,
    ]),
  ],
}
