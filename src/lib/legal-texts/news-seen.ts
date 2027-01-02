// Hasta qué día se vieron las novedades, en los textos legales (docs/legal/), tal como lo escribe la
// migración 20270101_190000_legal_texts_news_seen. Congelado con ella, igual que ./dofus-way.ts:
// parte de lo que publicó esa. Una fila nueva en cada tabla, detrás de la del camino de un Dofus. Sin
// fecha publicada: depende de cuándo salió lo anterior.
import { DOFUS_WAY_TEXTS } from './dofus-way'
import { tableHash } from './plan'
import type { LegalPage, LegalTexts } from './types'

const AFTER = 'ta-web:camino-dofus'

/** La tabla que publicó ./dofus-way.ts con una fila más. */
function pageWith(slug: string, section: string, row: readonly string[]): LegalPage {
  const published = DOFUS_WAY_TEXTS.pages
    .find((page) => page.slug === slug)!
    .tables.find((table) => table.section === section)!.after
  const at = published.findIndex((old) => old[0]!.startsWith(AFTER))
  if (at < 0) throw new Error(`No hay una fila «${AFTER}» en «${section}»`)
  const after = [...published.slice(0, at + 1), row, ...published.slice(at + 1)]
  return { slug, paragraphs: [], tables: [{ section, before: tableHash(published), after }] }
}

const KEY = 'ta-web:novedades-vistas'
const WHAT = 'hasta qué día viste las novedades de la web, para señalar lo nuevo'
const UNTIL = 'Hasta que lo borres'

export const NEWS_SEEN_TEXTS: LegalTexts = {
  pages: [
    pageWith('politica-de-privacidad', '8. Cookies y almacenamiento del navegador', [
      KEY,
      'Almacenamiento local',
      `Recordar ${WHAT}. No te identifica`,
      UNTIL,
    ]),
    pageWith('politica-de-cookies', 'Almacenamiento del navegador', [
      KEY,
      `Recuerda ${WHAT}. No te identifica`,
      UNTIL,
    ]),
  ],
}
