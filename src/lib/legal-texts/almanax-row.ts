// La fila de la lista de ofrendas del Almanax, corregida, tal como la escribe la migración
// 20261229_173000_legal_texts_almanax_row. Congelado con ella, igual que ./checklist-settings-row.ts:
// parte de lo que publicó ./almanax.ts. La lista pasa a ser de todos, también sin cuenta. Sin fecha
// publicada: depende de cuándo salió lo anterior.
import { ALMANAX_TEXTS } from './almanax'
import { tableHash } from './plan'
import type { LegalPage, LegalTexts } from './types'

const KEY = 'ta-web:almanax'

/** La tabla que publicó ./almanax.ts con su fila cambiada. */
function pageWith(slug: string, section: string, row: readonly string[]): LegalPage {
  const published = ALMANAX_TEXTS.pages
    .find((page) => page.slug === slug)!
    .tables.find((table) => table.section === section)!.after
  const after = published.map((old) => (old[0] === KEY ? row : old))
  if (!after.includes(row)) throw new Error(`No hay una fila «${KEY}» en «${section}»`)
  return { slug, paragraphs: [], tables: [{ section, before: tableHash(published), after }] }
}

const WHEN = 'solo si cambias tu lista de ofrendas del Almanax'
const WHAT =
  'tu lista de ofrendas del Almanax: los días que eliges, el servidor y cuántas ofrendas haces'
const UNTIL = 'Hasta que lo borres o cierres sesión'

export const ALMANAX_ROW_TEXTS: LegalTexts = {
  pages: [
    pageWith('politica-de-privacidad', '8. Cookies y almacenamiento del navegador', [
      KEY,
      `Almacenamiento local, ${WHEN}`,
      `Recordar ${WHAT}`,
      UNTIL,
    ]),
    pageWith('politica-de-cookies', 'Almacenamiento del navegador', [
      KEY,
      `S${WHEN.slice(1)}. Recuerda ${WHAT}. No te identifica`,
      UNTIL,
    ]),
  ],
}
