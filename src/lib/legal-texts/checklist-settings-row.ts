// La fila de los ajustes de las checklists, corregida, tal como la escribe la migración
// 20261227_013000_legal_texts_checklist_settings_row. Congelado con ella, igual que
// ./checklist-settings.ts: parte de lo que publicó esa. La clave también la escriben el filtro de
// pasos y «Ocultar las que tengo» del Dofus Ocre, y dura hasta que la borras o cierras sesión. Sin
// fecha publicada: depende de cuándo salió lo anterior.
import { CHECKLIST_SETTINGS_TEXTS } from './checklist-settings'
import { tableHash } from './plan'
import type { LegalPage, LegalTexts } from './types'

const KEY = 'ta-web:checklist-settings'

/** La tabla que publicó ./checklist-settings.ts con su fila cambiada. */
function pageWith(slug: string, section: string, row: readonly string[]): LegalPage {
  const published = CHECKLIST_SETTINGS_TEXTS.pages
    .find((page) => page.slug === slug)!
    .tables.find((table) => table.section === section)!.after
  const after = published.map((old) => (old[0] === KEY ? row : old))
  if (!after.includes(row)) throw new Error(`No hay una fila «${KEY}» en «${section}»`)
  return { slug, paragraphs: [], tables: [{ section, before: tableHash(published), after }] }
}

const WHEN =
  'solo si cambias los ajustes de una checklist, su filtro de pasos o «Ocultar las que tengo» en la del Dofus Ocre'
const HOW =
  'cómo quieres usar las checklists (qué paso se abre, qué se enseña en la lista y en cada paso, y el tamaño de la letra)'
const UNTIL = 'Hasta que lo borres o cierres sesión'

export const CHECKLIST_SETTINGS_ROW_TEXTS: LegalTexts = {
  pages: [
    pageWith('politica-de-privacidad', '8. Cookies y almacenamiento del navegador', [
      KEY,
      `Almacenamiento local, ${WHEN}`,
      `Recordar ${HOW}`,
      UNTIL,
    ]),
    pageWith('politica-de-cookies', 'Almacenamiento del navegador', [
      KEY,
      `S${WHEN.slice(1)}. Recuerda ${HOW}. No te identifica`,
      UNTIL,
    ]),
  ],
}
