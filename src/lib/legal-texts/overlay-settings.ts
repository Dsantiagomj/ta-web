// Los ajustes de «Encima del juego», en los textos legales (docs/legal/), tal como los escribe la
// migración 20261226_194500_legal_texts_overlay_settings. Congelado con ella, igual que ./games.ts:
// parte de lo que publicó esa. Una fila de cada tabla dice lo que ahora se guarda. Sin fecha
// publicada: depende de cuándo salió lo anterior.
import { GAMES_TEXTS } from './games'
import { tableHash } from './plan'
import type { LegalPage, LegalTexts } from './types'

const PUBLISHED = 'ta-encima:tamano y ta-encima: con el nombre de la guía'

/** La tabla que publicó ./games.ts con la fila de «Encima del juego» cambiada. */
function pageWith(slug: string, section: string, row: readonly string[]): LegalPage {
  const published = GAMES_TEXTS.pages
    .find((page) => page.slug === slug)!
    .tables.find((table) => table.section === section)!.after
  const after = published.map((old) => (old[0] === PUBLISHED ? row : old))
  if (!after.includes(row)) throw new Error(`No hay una fila «${PUBLISHED}» en «${section}»`)
  return {
    slug,
    paragraphs: [],
    tables: [{ section, before: tableHash(published), after }],
  }
}

const KEYS = 'ta-encima-ajustes, ta-encima:tamano y ta-encima: con el nombre de la guía'
const HOW =
  'cómo quieres ver la ventana (las capturas, el tamaño de la letra, el modo y qué hace al marcar una misión) y el paso en el que quedaste en cada guía'

export const OVERLAY_SETTINGS_TEXTS: LegalTexts = {
  pages: [
    pageWith('politica-de-privacidad', '8. Cookies y almacenamiento del navegador', [
      KEYS,
      'Almacenamiento local, solo si usas «Encima del juego»',
      `Recordar ${HOW}`,
      'Hasta que cierras sesión',
    ]),
    pageWith('politica-de-cookies', 'Almacenamiento del navegador', [
      KEYS,
      `Solo si usas «Encima del juego». Recuerdan ${HOW}`,
      'Hasta que cierras sesión',
    ]),
  ],
}
