/* eslint-disable @next/next/no-img-element -- arte decorativo con tamaño fijo y sin el
   optimizador de Next (la política de imágenes del sitio es de las guías, no de estas pantallas) */
import astrub from './art/astrub-1200.webp'
import krosmoz from './art/krosmoz-640.webp'
import torreQuestion from './art/torre-pregunta-344.webp'
import { entrarStrings as s } from './entrar-strings'

const ART = {
  signIn: { copy: s.art.signIn, landscape: astrub, torre: '/img/torre/recorte.webp', size: 272 },
  signUp: { copy: s.art.signUp, landscape: krosmoz, torre: torreQuestion.src, size: 344 },
} as const

/**
 * La columna del arte de /entrar y /entrar/registro (DESIGN.md, «Art column»): un paisaje de
 * zona, la sombra que lo funde con el fondo y, abajo, Torre con lo que da la cuenta. No lleva
 * nada que el formulario no diga. Solo desde 64rem; debajo no se pinta (members.css).
 */
export function EntrarArt({ variant }: { variant: keyof typeof ART }) {
  const { copy, landscape, torre, size } = ART[variant]
  return (
    <aside className="mb-auth__art mb-art" aria-label={s.art.label}>
      <img
        className="mb-art__bg"
        src={landscape.src}
        alt=""
        width={landscape.width}
        height={landscape.height}
      />
      <div className="mb-art__shade" />
      <div className="mb-art__in">
        <img src={torre} alt={copy.alt} width={size} height={size} />
        <div>
          <h2 className="mb-art__title">{copy.title}</h2>
          <ul className="mb-art__list">
            {copy.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      </div>
    </aside>
  )
}
