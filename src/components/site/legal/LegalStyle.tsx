import { inlineCss } from '@/lib/site/inline-css'

import sheet from './legal.pcss?raw'

const SHEET = inlineCss(sheet)

/** La hoja de los textos legales, dentro del HTML (docs/agents/nextjs.md, Three stylesheets). */
export const LegalStyle = () => (
  <style href="legal-page" precedence="medium">
    {SHEET}
  </style>
)
