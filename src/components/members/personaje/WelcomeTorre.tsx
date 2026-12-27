import { StaticImg } from '@/components/site/StaticImg'

/** Torre preguntando, junto al título de las dos pantallas de la primera vez. */
export const WelcomeTorre = () => (
  <StaticImg
    className="mb-welcome__torre"
    src="/img/inicio/torre-pregunta-172.webp"
    srcSet="/img/inicio/torre-pregunta-172.webp 1x, /img/inicio/torre-pregunta-344.webp 2x"
    width={172}
    height={172}
  />
)
