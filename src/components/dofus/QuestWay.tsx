import { uiStrings } from '@/components/ui/strings'
import { TRAVEL_ID } from '@/lib/dofus-guides/travel'
import { wayScript } from '@/lib/dofus-guides/way-script'
import { inlineCss } from '@/lib/site/inline-css'

import barSheet from './dofus-bar.pcss?raw'
import travelSheet from './dofus-travel.pcss?raw'

const SHEET = inlineCss(barSheet) + inlineCss(travelSheet)

// Los huecos llegan vacíos: los llena way-script.ts antes de que React hidrate, y React no los toca.
const EMPTY = { __html: '' }

/** La barra del camino, bajo la cabecera del sitio: el primer elemento de la página. */
export const QuestWayBar = () => (
  <>
    <style href="dofus-bar" precedence="medium">
      {SHEET}
    </style>
    <nav className="dbar dbar--quest" suppressHydrationWarning dangerouslySetInnerHTML={EMPTY} />
  </>
)

/** Las migas de quien viene por el camino, en lugar de las del logro. */
export const QuestWayCrumbs = () => (
  <nav
    className="crumbs crumbs--way"
    aria-label={uiStrings.breadcrumb}
    suppressHydrationWarning
    dangerouslySetInnerHTML={EMPTY}
  />
)

/**
 * Una guía de misión por dentro del camino de un Dofus (DESIGN.md, Quest inside a Dofus path). Va tras la
 * cabecera de la misión: la primera pintura espera a que estén las piezas que viajan.
 */
export const QuestWay = () => (
  <>
    <script id={TRAVEL_ID} dangerouslySetInnerHTML={{ __html: wayScript }} />
    <link rel="expect" href={`#${TRAVEL_ID}`} blocking="render" />
  </>
)
