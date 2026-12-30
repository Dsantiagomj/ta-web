// El camino de la guía de Dofus que se abrió, en los textos legales (docs/legal/), tal como lo escribe la
// migración 20261230_020000_legal_texts_dofus_way. Congelado con ella, igual que ./shared-until.ts: parte
// de lo que publicó esa. Una fila nueva en cada tabla, detrás de la de hasta
// cuándo se compartió. Sin fecha publicada: depende de cuándo salió lo anterior.
import { tableHash } from './plan'
import { SHARED_UNTIL_TEXTS } from './shared-until'
import type { LegalPage, LegalTexts } from './types'

const AFTER = 'ta-web:compartidas-hasta'

/** La tabla que publicó ./shared-until.ts con una fila más. */
function pageWith(slug: string, section: string, row: readonly string[]): LegalPage {
  const published = SHARED_UNTIL_TEXTS.pages
    .find((page) => page.slug === slug)!
    .tables.find((table) => table.section === section)!.after
  const at = published.findIndex((old) => old[0] === AFTER)
  if (at < 0) throw new Error(`No hay una fila «${AFTER}» en «${section}»`)
  const after = [...published.slice(0, at + 1), row, ...published.slice(at + 1)]
  return { slug, paragraphs: [], tables: [{ section, before: tableHash(published), after }] }
}

const KEY = 'ta-web:camino-dofus'
const WHEN = 'solo si abres la guía de un Dofus'
const WHAT = 'el camino de esa guía, para seguirlo cuando abres sus misiones'
const UNTIL = 'Hasta que cierras la pestaña'

export const DOFUS_WAY_TEXTS: LegalTexts = {
  pages: [
    pageWith('politica-de-privacidad', '8. Cookies y almacenamiento del navegador', [
      KEY,
      `Almacenamiento de la pestaña, ${WHEN}`,
      `Recordar ${WHAT}`,
      UNTIL,
    ]),
    pageWith('politica-de-cookies', 'Almacenamiento del navegador', [
      `${KEY} (almacenamiento de la pestaña)`,
      `S${WHEN.slice(1)}. Recuerda ${WHAT}. No te identifica`,
      UNTIL,
    ]),
  ],
}
