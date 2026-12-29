// Hasta cuándo se compartieron las checklists de quien tuvo Premium, en los textos legales
// (docs/legal/), tal como la escribe la migración 20261229_210000_legal_texts_shared_until.
// Congelado con ella, igual que ./almanax-row.ts: parte de lo que publicó esa. Una fila nueva en
// cada tabla, detrás de la del Almanax. Sin fecha publicada: depende de cuándo salió lo anterior.
import { ALMANAX_ROW_TEXTS } from './almanax-row'
import { tableHash } from './plan'
import type { LegalPage, LegalTexts } from './types'

const AFTER = 'ta-web:almanax'

/** La tabla que publicó ./almanax-row.ts con una fila más. */
function pageWith(slug: string, section: string, row: readonly string[]): LegalPage {
  const published = ALMANAX_ROW_TEXTS.pages
    .find((page) => page.slug === slug)!
    .tables.find((table) => table.section === section)!.after
  const at = published.findIndex((old) => old[0] === AFTER)
  if (at < 0) throw new Error(`No hay una fila «${AFTER}» en «${section}»`)
  const after = [...published.slice(0, at + 1), row, ...published.slice(at + 1)]
  return { slug, paragraphs: [], tables: [{ section, before: tableHash(published), after }] }
}

const KEY = 'ta-web:compartidas-hasta'
const WHAT = 'qué día se acabó, para saber hasta cuándo se sincronizaron tus checklists'
const UNTIL = 'Hasta que vuelves a tener Premium o cierras sesión'

export const SHARED_UNTIL_TEXTS: LegalTexts = {
  pages: [
    pageWith('politica-de-privacidad', '8. Cookies y almacenamiento del navegador', [
      KEY,
      'Almacenamiento local, solo si tuviste Premium y se te acabó',
      `Recordar ${WHAT}`,
      UNTIL,
    ]),
    pageWith('politica-de-cookies', 'Almacenamiento del navegador', [
      KEY,
      `Solo si tuviste Premium y se te acabó. Recuerda ${WHAT}`,
      UNTIL,
    ]),
  ],
}
