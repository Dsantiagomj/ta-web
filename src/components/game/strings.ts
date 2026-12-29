// Textos de los componentes de las páginas de guía. Un segundo idioma sería traducir
// este módulo.

import { formatAmount } from '@/lib/guides/display'

export const gameStrings = {
  levelValue: (level: number) => `Nivel ${level}`,
  quantity: (quantity: number, name: string) => `${formatAmount(quantity)} × ${name}`,
  quantityPrefix: (quantity: number) => `${formatAmount(quantity)} × `,
  quantitySuffix: (quantity: number) => `× ${formatAmount(quantity)}`,
  coordinates: {
    copyLabel: (coordinates: string, command: string) => `${coordinates}, copiar ${command}`,
    button: 'Copiar',
    copied: (command: string) => `Copiado: ${command}`,
    copyFailed: (command: string) => `Escribe ${command} en el chat`,
  },
  /** Los objetos copian su nombre, para buscarlo en el juego (DESIGN.md, Item chip). */
  items: {
    /** El botón es el nombre: «Copiar Pluma de Kwak de viento». */
    copyLabel: (name: string) => `Copiar ${name}`,
    copyFailed: (name: string) => `No se pudo copiar. Busca «${name}» en el juego.`,
  },
  header: {
    /** Las partes del subtítulo, unidas con « - ». */
    zone: (zone: string) => `Misión de ${zone}`,
    level: (level: number) => `Nivel ${level}`,
    achievement: (position: number, total: number) => `Misión ${position} de ${total}`,
    separator: ' - ',
    repeats: { daily: 'Diaria', weekly: 'Semanal' },
    giver: 'Empieza con ',
    prerequisites: 'Prerrequisitos',
    needs: 'Necesitarás',
    rewards: 'Recompensas',
    quantity: (quantity: number) => `${formatAmount(quantity)} ×`,
    kamas: 'kamas',
    xp: 'XP',
    /** «9 800 a 16 380 XP»: de la XP del nivel óptimo a la del tope. */
    xpRangeJoin: 'a',
    /** El tramo de nivel de una recompensa que cambia con el nivel. */
    levelRange: (from: number, to: number) => `Nivel ${from} a ${to}`,
    /** La bolsa con los objetos de la recompensa: «4 objetos», con la cifra aparte. */
    bagCount: (count: number) => (count === 1 ? 'objeto' : 'objetos'),
    bagList: 'Objetos de recompensa',
  },
  steps: {
    title: 'Pasos',
    /** La frase de inicio de un paso 1 sin texto: «Habla con {PNJ} [x,y] para empezar la misión.» */
    startBefore: 'Habla con ',
    startAfter: ' para empezar la misión.',
  },
  /** El mapa con la ruta de la misión, al lado de los pasos (DESIGN.md, Quest route). */
  route: {
    title: 'La ruta de la misión',
    map: 'Mapa del Mundo de los Doce con las paradas de la misión',
    mapOf: (world: string) => `Mapa de ${world} con las paradas de la misión`,
    /** Cuando un paso nombra varios sitios y no hay un orden que seguir. */
    sites: {
      title: 'Los sitios de la misión',
      map: 'Mapa del Mundo de los Doce con los sitios de la misión',
      mapOf: (world: string) => `Mapa de ${world} con los sitios de la misión`,
    },
    /** «Ir al paso de Surivitna [20,-27]». */
    goTo: (name: string | undefined, coordinates: string) =>
      `Ir al paso de ${name ? `${name} ` : ''}${coordinates}`,
    seeWhole: 'Ver toda la ruta',
    follow: 'Seguir mi paso',
  },
  /** La tarjeta de la siguiente misión: «Nivel 25. Te la da Kerubim Crepin [3,-17] al terminar esta.» */
  next: {
    eyebrow: 'Siguiente misión',
    level: 'Nivel',
    givenBy: 'Te la da',
    afterThis: 'al terminar esta.',
  },
  torre: {
    title: 'Recomendaciones de Torre',
  },
  chain: {
    label: 'Cadena del logro',
  },
  /** La muestra de «Encima del juego» al final de la guía, sin Premium. */
  overlayPromo: {
    title: 'Esta guía, encima del juego',
    text: [
      'Con Premium la sigues paso a paso en una ventana pequeña mientras juegas, sin cambiar de pantalla.',
      'Al terminar, la marcas como hecha y sale hecha en tus checklists, logros y guías de Dofus. También la guardas sin conexión, con tus notas y sin anuncios.',
    ],
    step: (number: number, total: number) => `Paso ${number} de ${total}`,
    previous: 'Anterior',
    next: 'Siguiente',
  },
  /** El final de la guía: lo que sigue, como una escena. */
  end: {
    label: 'Final de la guía',
    nextAchievement: 'Terminas el logro. El siguiente',
    startsIn: (zone: string) => `Empieza en ${zone}.`,
    goQuest: 'Seguir con la misión',
    goAchievement: 'Ver el logro',
  },
  video: {
    watch: (title: string) => `Ver el vídeo: ${title}`,
    source: 'YouTube, Torrente Arcano',
  },
}
