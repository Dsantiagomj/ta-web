import { inlineCss } from '@/lib/site/inline-css'

import sheet from './achievement-page.pcss?raw'

const SHEET = inlineCss(sheet)

/**
 * La hoja de la página de un logro, dentro del HTML: la ruta /<slug> junta en un archivo el CSS de
 * todas sus páginas (docs/agents/nextjs.md, Three stylesheets per page at most).
 */
export const PageStyle = () => (
  <style href="achievement-page" precedence="medium">
    {SHEET}
  </style>
)
