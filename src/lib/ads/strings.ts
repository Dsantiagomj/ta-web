import type { ScriptProblem } from './networks'

// Los textos del global «Publicidad» del panel, para Torre: de tú y sin jerga.

export const adsStrings = {
  label: 'Publicidad',
  intro:
    'Las redes de anuncios de la web. Los miembros premium no ven ninguna, y nunca salen en el panel, al entrar ni en Mi cuenta. Lo que guardes se ve en la siguiente visita.',
  enabled: {
    label: 'Anuncios encendidos',
    description: 'Apágalo para quitar todos los anuncios de la web a la vez, sin borrar las redes.',
  },
  networks: {
    label: 'Redes de anuncios',
    singular: 'Red',
    plural: 'Redes',
    description:
      'Cargan en este orden. Para añadir una, pega el código que te da la red. Ojo: el script de una red se ejecuta en todas las páginas de la web; pon solo redes de confianza.',
  },
  name: { label: 'Nombre' },
  active: {
    label: 'Activa',
    description: 'Desmárcala para dejar de cargarla sin perder lo que tiene escrito.',
  },
  script: {
    label: 'Script',
    description:
      'La dirección del script (https://…) o la etiqueta <script src="…"></script> entera que te da la red: al guardar se queda solo la dirección.',
    problems: {
      empty: 'Pega la dirección del script o la etiqueta <script> de la red.',
      tag: 'Pega una sola etiqueta <script src="…"></script>, sin código dentro. Si la red te da código suelto, pídele la versión con src.',
      url: 'No es una dirección: tiene que empezar por https://.',
      https: 'La dirección tiene que empezar por https://.',
      credentials: 'La dirección no puede llevar usuario ni contraseña.',
      crossorigin: 'La etiqueta solo puede llevar crossorigin="anonymous".',
    } satisfies Record<ScriptProblem, string>,
  },
  crossOrigin: {
    label: 'Con crossorigin="anonymous"',
    description: 'Márcalo si la etiqueta de la red lo lleva. Se marca solo al pegar la etiqueta.',
  },
  waitsForConsent: {
    label: 'Espera al banner de consentimiento',
    description:
      'Carga después de las redes que no esperan (AdSense, que pone el banner de cookies). Márcalo en toda red que no sea AdSense: así nunca carga antes de que el visitante pueda decidir. Si no hay ninguna red activa sin marcar, estas no cargan.',
  },
  adsTxt: {
    label: 'Líneas de ads.txt',
    description:
      'Las que te da la red, una por renglón. Salen en torrentearcano.com/ads.txt mientras la red esté activa.',
  },
  dashboard: {
    label: 'Panel de la red',
    description: 'La dirección donde ves los ingresos y las impresiones de esta red.',
    open: (name: string) => `Abrir el panel de ${name || 'la red'}`,
    invalid: 'Tiene que ser una dirección que empiece por https://.',
  },
}
