'use client'

import { errorStrings as s } from './(frontend)/strings'

// Los colores de Amakna, el tema por defecto, oscuro o claro según el sistema: sin el layout no
// llegan la hoja del sitio, las fuentes ni el script del modo. Todo en línea y lo mínimo, porque
// Next carga este archivo en cada página (DESIGN.md, Layout: Error pages).
const css = `body{margin:0;min-height:100vh;display:grid;place-content:center;gap:1rem;padding:2rem;background:#14110e;color:#f6f2ea;font:1.125rem/1.5 system-ui,sans-serif}h1{margin:0;font-size:2.25rem;line-height:1.1;text-transform:uppercase}p{margin:0;max-width:60ch;color:#d6cdc0}button{justify-self:start;min-height:2.75rem;padding:0 1.25rem;border:0;border-radius:.75rem;background:#b5e04a;color:#141a05;font:inherit;font-weight:700;cursor:pointer}@media (prefers-color-scheme:light){body{background:#f5f0e6;color:#1d1813}p{color:#43392f}button{background:#a8d63c;color:#172105}}`

/**
 * Lo que se ve si falla el propio layout del sitio (sus lecturas de la base, SA-07): en lugar de
 * la página de Next en inglés, el título, la frase y un botón que vuelve a cargar la página.
 * `reset` no basta: volvería a pintar el mismo layout roto sin pedirlo de nuevo al servidor.
 */
export default function GlobalError(_: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="es">
      <head>
        <title>{s.documentTitle}</title>
        <meta name="robots" content="noindex" />
        <style>{css}</style>
      </head>
      <body>
        <h1>{s.title}</h1>
        <p>{s.lead}</p>
        <button type="button" onClick={() => window.location.reload()}>
          {s.reload}
        </button>
      </body>
    </html>
  )
}
