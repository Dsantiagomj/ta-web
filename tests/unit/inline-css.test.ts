import { describe, expect, it } from 'vitest'

import { inlineCss } from '@/lib/site/inline-css'

describe('inlineCss', () => {
  it('quita comentarios y sangrías sin tocar los espacios que significan algo', () => {
    const sheet = `
      /* Un comentario
         de dos líneas */
      .a .b:hover > .c,
      .d {
        margin: calc(1rem - 2px) auto;
        /* otro */
        content: '';
      }
      @media (min-width: 80rem) and (hover: hover) {
        .e { color: rgb(0 0 0 / 0.5); }
      }`
    expect(inlineCss(sheet)).toBe(
      ".a .b:hover > .c,.d{margin: calc(1rem - 2px) auto;content: '';}" +
        '@media (min-width: 80rem) and (hover: hover){.e{color: rgb(0 0 0 / 0.5);}}',
    )
  })
})
