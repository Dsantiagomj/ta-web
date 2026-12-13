import { membersMode } from '@/lib/members/flags'

import { commentStrings as s } from './strings'

import '../game.css'

/**
 * La sección de comentarios al final de una guía de misión (DESIGN.md, Quest comments). La
 * página sigue siendo ISR: aquí solo van el título, la frase y un punto de montaje vacío con
 * la guía; la isla (CommentsIsland.tsx) se carga con `import()` desde PageEnhancements cuando
 * el lector se acerca, y pide los comentarios a /api/comentarios. Con las cuentas apagadas no
 * hay sección: la API respondería 404. En la beta cerrada la sección va oculta y sin ninguna
 * entrada: PageEnhancements la abre solo a quien ya tiene sesión (beta-reveal.ts).
 */
export function CommentsSection({ guideId }: { guideId: number }) {
  const mode = membersMode(process.env)
  if (mode === 'off') return null
  return (
    <section
      id="comentarios"
      className="cmts"
      aria-labelledby="comentarios-titulo"
      hidden={mode === 'beta'}
    >
      <h2 id="comentarios-titulo" className="cmts__title">
        {s.title}
      </h2>
      <p className="cmts__sub">{s.subtitle}</p>
      {/* Su altura mínima guarda sitio para la isla y no mueve la página al llegar. */}
      <div className="cmts__mount" data-comments={guideId} />
    </section>
  )
}
