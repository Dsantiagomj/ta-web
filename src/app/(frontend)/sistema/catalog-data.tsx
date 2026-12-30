import { CoordinatesChip } from '@/components/game/Coordinates'
import { FightBlock } from '@/components/game/FightBlock'
import { TorreTips } from '@/components/game/TorreTips'
import type { Achievement, GameItem, Monster } from '@/components/game/types'
import { Callout } from '@/components/ui/Callout'
import { Figure } from '@/components/ui/Figure'
import type { ImageAsset } from '@/components/ui/types'
import type { ClassQuest } from '@/lib/achievements/class-quests'
import type { IndexAchievement, IndexZone } from '@/lib/achievements/metalogros'
import type { AchievementNeeds, PageQuest, QuestPath } from '@/lib/achievements/page'
import { ASTRUB, CROCANTERIA, KROSMOZ, MERIANA } from '@/components/home/art'
import type { ChecklistEntry, ChecklistTeaser } from '@/lib/checklists/list'
import type { DofusIndexView } from '@/lib/dofus-guides/index-view'
import { dofusPlace } from '@/lib/dofus-guides/places'
import type { DofusGuideView, PartView } from '@/lib/dofus-guides/page'
import { pathStops } from '@/lib/dofus-guides/path-view'
import type {
  GuideBlock,
  NextQuestCardData,
  QuestHeaderData,
  RichTextState,
} from '@/lib/guides/page'
import type { GuideEnding } from '@/lib/guides/ending'
import type { OverlayDemo } from '@/lib/guides/overlay-demo'
import { routeView } from '@/lib/guides/route-view'
import { BREEDS } from '@/lib/members/breeds'

// Contenido real del catálogo: la guía de Torre «Seis pies bajo tierra» (DofusDB 1976),
// «Entretanto, un renacer» (2420) y el vídeo de «Intoxicación profunda» (1433), con el arte
// del juego de las maquetas de la guía. Las imágenes de public/img/sistema son variantes
// AVIF y WebP generadas una vez desde esas maquetas; las capturas tienen además anchos
// menores (scripts/build-catalog-images.ts), «nombre-480.webp», para srcset.

const DIR = '/img/sistema'

/** Una imagen del catálogo; con `narrower`, los anchos menores que tiene en disco. */
function art(name: string, width: number, height: number, narrower: number[] = []): ImageAsset {
  const image: ImageAsset = {
    src: `${DIR}/${name}.webp`,
    avif: `${DIR}/${name}.avif`,
    width,
    height,
  }
  if (narrower.length === 0) return image
  const set = (format: 'avif' | 'webp') => [
    ...narrower.map((w) => ({ src: `${DIR}/${name}-${w}.${format}`, width: w })),
    { src: `${DIR}/${name}.${format}`, width },
  ]
  return { ...image, srcSet: set('webp'), avifSrcSet: set('avif') }
}

const icon = (name: string) => art(name, 96, 96)

export const images = {
  // El PNJ de la misión, del renderizador de DofusDB, recortado como en el refresco.
  npcRight: art('npc-4412-right', 331, 720),
  npcLeft: art('npc-4412-left', 331, 720),
  combat: art('seis-pies-combate', 960, 656, [480, 800]),
  hupeEsse: art('seis-pies-hupe-esse', 800, 551, [480]),
  kerubim: art('seis-pies-kerubim', 480, 345),
  video: art('video-ron-marino', 800, 450, [480]),
}

export const imageAlt = {
  hupeEsse:
    'El personaje humanoide recibe un paquete en una biblioteca de madera, con una librería llena de libros y una escalera de madera.',
}

export const items = {
  pico: { name: 'Pico de tofu', icon: icon('item-366') },
  intestino: { name: 'Intestino de araknáusea', icon: icon('item-373') },
  pelos: { name: 'Pelos de arakna enferma', icon: icon('item-388') },
  ojo: { name: 'Ojo de arakmutada', icon: icon('item-2491') },
  esmeralda: { name: 'Dofus Esmeralda', icon: icon('item-737') },
  purpura: { name: 'Dofus Púrpura', icon: icon('item-694') },
  // Un objeto de misión (DofusDB super tipo 14): no se busca en el mercado, no se copia.
  kamaHielo: { name: 'Kama de hielo', icon: icon('item-11196') },
} satisfies Record<string, GameItem>

export const monsters = {
  raman: { name: 'Ramán famélico', icon: icon('monster-241') },
  milirrata: { name: 'Milirrata famélica', icon: icon('monster-239') },
  miserata: { name: 'Miserata famélica', icon: icon('monster-254') },
} satisfies Record<string, Monster>

export const achievement: Achievement = {
  name: 'La ocasión hace al ladrón',
  href: '#logro',
  icon: { src: `${DIR}/ach-203.webp`, avif: `${DIR}/ach-203.avif`, width: 48, height: 48 },
}

export const guide = {
  title: 'Seis pies bajo tierra',
  start: { x: 7, y: -19 },
  reward: { xp: 16380, kamas: 390 },
}

export const fight = [
  { item: monsters.raman, quantity: 1 },
  { item: monsters.milirrata, quantity: 1 },
  { item: monsters.miserata, quantity: 1 },
]

/**
 * Una tabla del cuerpo (DESIGN.md, Table block): la primera columna nombra cada fila y las
 * cifras van a la derecha. La última columna, de texto largo, hace que en el móvil se desplace.
 */
export const table: Extract<GuideBlock, { kind: 'table' }> = {
  kind: 'table',
  key: 'tabla',
  title: 'Los jalatós de Amakna',
  rowHeaders: true,
  columns: [
    { header: 'Monstruo', align: 'start' },
    { header: 'Nivel', align: 'end' },
    { header: 'Vitalidad', align: 'end' },
    { header: 'Zona', align: 'center' },
    { header: 'Lo que suelta', align: 'start' },
  ],
  rows: [
    ['Jalató', '1-5', '80', 'Amakna', 'Lana de jalató y cuero de jalató'],
    ['Jalatín blanco', '1-5', '25', 'Amakna', 'Lana de jalatín blanco'],
    ['Jalatín negro', '1-5', '25', 'Amakna', 'Lana de jalatín negro'],
    ['Jalató de guerra', '6-10', '240', 'Amakna', 'Cuerno de jalató'],
    ['Jalató Real', '30', '1 350', 'Amakna', 'Corona del Jalató Real, solo en su mazmorra'],
  ],
}

/** La tarjeta de la siguiente misión, con arte y sin él. */
export const nextQuest: NextQuestCardData = {
  title: 'El cazador cazado',
  href: '#el-cazador-cazado',
  level: 25,
  npc: 'Kerubim Crepin',
  coordinates: { x: 3, y: -17 },
  art: images.kerubim,
}

/** El final de una guía: con otra misión detrás y, con la última del logro, el logro que sigue. */
export const endings: Record<'quest' | 'achievement', GuideEnding> = {
  quest: {
    next: { kind: 'quest', card: nextQuest },
    scene: images.kerubim,
    giver: images.npcLeft,
    chain: {
      name: achievement.name,
      href: achievement.href,
      quests: [
        { title: 'Esto hace aguas', href: '#esto-hace-aguas' },
        { title: 'Seis pies bajo tierra' },
        { title: 'El cazador cazado', href: '#el-cazador-cazado' },
        { title: 'Un mal día' },
      ],
      current: 1,
    },
  },
  achievement: {
    next: {
      kind: 'achievement',
      title: 'La gran biblioteca',
      href: '#la-gran-biblioteca',
      levels: 'Nivel 20 a 35',
      zone: 'Astrub',
    },
    chain: {
      name: achievement.name,
      quests: [{ title: 'Un mal día', href: '#un-mal-dia' }, { title: 'La huida' }],
      current: 1,
    },
  },
}

/** La muestra de «Encima del juego» al final de una guía. */
export const overlaySample: OverlayDemo = {
  shot: images.kerubim,
  steps: [
    { number: 4, text: 'Ve a [7,-19] y baja a la alcantarilla.' },
    { number: 5, text: 'Vence a los tres monstruos famélicos.' },
    { number: 6, text: 'Vuelve con Hupe Esse.' },
  ],
  total: 8,
}

/** La cabecera de «Seis pies bajo tierra», con el PNJ, el logro y el rango de XP. */
export const header: QuestHeaderData = {
  meta: {
    zone: 'Astrub',
    level: 20,
    achievement: { position: 2, total: 3 },
  },
  giver: {
    name: 'Hupe Esse',
    right: images.npcRight,
    left: images.npcLeft,
    coordinates: { x: 7, y: -19 },
  },
  // Una fila que es el título entero y una frase que solo enlaza el título que nombra.
  prerequisites: [
    { label: 'Esto hace aguas', href: '#esto-hace-aguas', quest: true },
    {
      label: 'Terminar la misión Esto hace aguas para continuar',
      segments: [
        { text: 'Terminar la misión ' },
        { text: 'Esto hace aguas', href: '#esto-hace-aguas' },
        { text: ' para continuar' },
      ],
      quest: true,
    },
  ],
  // Varios objetos, para ver sus columnas, y las notas debajo. El tercero lleva el paréntesis
  // de su nota de Torre bajo el nombre; el último es un objeto de misión, sin copia.
  needs: {
    items: [
      { item: items.ojo, quantity: 3 },
      { item: items.intestino, quantity: 2 },
      {
        item: items.pelos,
        quantity: 10,
        detail: 'se compran en el mercadillo de recursos de Astrub',
      },
      { item: items.kamaHielo, quantity: 25, quest: true },
    ],
    notes: [
      { quantity: 1, label: 'Combate (solo)', combat: true },
      { quantity: 1, label: 'Mazmorra Guarida del Maxilubo', combat: false },
      {
        label: 'Tener el Dofus Esmeralda',
        combat: false,
        segments: [{ text: 'Tener el ' }, { text: 'Dofus Esmeralda', href: '#dofus-esmeralda' }],
      },
    ],
  },
  rewards: {
    xp: { min: 9800, max: 16380 },
    kamas: 390,
    items: [
      { item: items.pico, quantity: 1 },
      { item: items.intestino, quantity: 1 },
      { item: items.pelos, quantity: 1 },
      { item: items.ojo, quantity: 1 },
    ],
    notes: [],
  },
}

/**
 * «Intoxicación profunda» sin PNJ ni logro, y con un objeto sin icono importado: el hueco
 * queda vacío. Las líneas de Torre sin icono no llevan hueco. «Diaria», como si se repitiera.
 */
export const headerWithout: QuestHeaderData = {
  meta: { zone: 'Sufokia', level: 200, repeats: 'daily' },
  prerequisites: [{ label: 'Nivel mínimo 200', quest: false }],
  needs: {
    items: [{ item: { name: 'Ron marino' }, quantity: 10 }],
    notes: [{ label: 'Literalmente nada más', combat: false }],
  },
  rewards: { xp: { max: 1000000 }, kamas: 21990, items: [], notes: [] },
}

/** Los pasos del catálogo: el número, el contenido y, en el 3, una chincheta del paso. */
export const steps = (prefix: string) => [
  {
    id: `${prefix}-paso-1`,
    content: (
      <>
        <p>
          Habla con <strong>Hupe Esse</strong> <CoordinatesChip x={7} y={-19} /> para empezar la
          misión.
        </p>
        <Figure
          image={images.hupeEsse}
          alt={imageAlt.hupeEsse}
          caption="Hupe Esse, en la Biblioteca de Astrub."
        />
      </>
    ),
  },
  {
    id: `${prefix}-paso-2`,
    content: (
      <>
        <p>
          Habla con <strong>Luci</strong> <CoordinatesChip x={3} y={-17} />. Vas a empezar una lucha
          contra:
        </p>
        <FightBlock monsters={fight} />
        <Callout variant="warning">
          Las anutrof <strong>no</strong> deben morir. Debes ganar esta lucha sin que se muera
          ninguna de ellas.
        </Callout>
        <TorreTips>
          <ul>
            <li>
              En la preparación del combate, puedes ordenarlas para que estén lo más lejos posible.
            </li>
            <li>
              Intenta vencer primero al <strong>Ramán</strong>: pega de lejos y te puede quitar PA.
            </li>
          </ul>
        </TorreTips>
      </>
    ),
  },
  {
    id: `${prefix}-paso-3`,
    pin: { x: 4, y: -15 },
    content: (
      <p>
        Una vez terminado el combate, vuelve a hablar con cualquiera de las anutrof y te
        acompañarán. Deberás escoltarlas fuera de allí.
      </p>
    ),
  },
]

/** La ruta de esos pasos: Astrub y, con el tercero, un portal a Xelorium. */
export const route = (prefix: string) =>
  routeView(
    [
      {
        ...{ step: 0, x: 7, y: -19, world: 1, place: 'Ciudad de Astrub' },
        ...{ npc: 'Hupe Esse', image: images.npcRight },
      },
      { step: 1, x: 3, y: -17, world: 1, place: 'Ciudad de Astrub', npc: 'Luci' },
      { step: 2, x: 2, y: 7, world: 15, place: 'Caminos del Ayer', scene: images.video },
    ],
    { prefix: `${prefix}-` },
  )!

/** Tres sitios de un mismo paso: no hay viaje, solo el mapa. */
export const routeSites = (prefix: string) =>
  routeView(
    [
      { step: 0, x: 26, y: 22, world: 1, npc: 'Calado Peul' },
      { step: 0, x: 9, y: 1, world: 1, place: 'Río Kawaii' },
      { step: 0, x: 22, y: 19, world: 1, place: 'Sufokia' },
    ],
    { prefix: `${prefix}-` },
  )!

export const prose =
  'A continuación, dirígete a [1,-17] para hablar con Gasdora. Si te pierdes, el zaap está en [ 5 , -18 ]. Nivel [20] no es una coordenada.'

// Las misiones de Bonta y de Brâkmar como las escribe Torre: «Bonta:» en negrita y la lista
// debajo (DESIGN.md, City lists). GuideRichText las pinta como el panel de cada ciudad.
const cityText = (text: string, format = 0) => ({ type: 'text', text, format, version: 1 })
const cityMissions = (prefix: string, names: string[]) => ({
  type: 'list',
  tag: 'ol',
  listType: 'number',
  start: 1,
  version: 1,
  children: names.map((name, index) => ({
    type: 'listitem',
    value: index + 1,
    version: 1,
    children: [
      {
        type: 'link',
        version: 1,
        fields: { url: `#${prefix}-${index + 1}`, linkType: 'custom', newTab: false },
        children: [cityText(name, 1)],
      },
    ],
  })),
})

export const cityLists = {
  root: {
    type: 'root',
    version: 1,
    children: [
      { type: 'paragraph', version: 1, children: [cityText('Bonta:', 1)] },
      cityMissions('bonta', [
        'Entrenamiento con Tarche.',
        'La camarera Doña Claudia.',
        'Pan para los valientes.',
        'Ned el dentista.',
        'Entrenamiento con Torcha.',
        'Cartas especiales de Amayiro.',
        'A vista de pájaro.',
        '¡Nada de vagos en las filas!',
        'Primera visita a Brakmar.',
        'Un jabalí demasiado agresivo...',
      ]),
      { type: 'paragraph', version: 1, children: [cityText('Brakmar:', 1)] },
      cityMissions('brakmar', [
        'El loco entrechocar de las armas.',
        'El profesional.',
        'Un latigazo.',
        'El dentista demente.',
        'La revancha de Mak.',
        'Un arma blanca muy oscura.',
        'La ejecución.',
        'Hay que castigar a... algunos guardias de honor.',
        'Un lamentable descuido.',
        'Cabeza blanda.',
      ]),
    ],
  },
} as unknown as RichTextState

export const video = {
  url: 'https://www.youtube.com/watch?v=VaY3tyYTq4A',
  title: 'El camino hacia los ron marino | DOFUS 3.0',
}

// Textos de muestra del catálogo: contenido como el de una guía, no textos de la interfaz.
export const samples = {
  callouts: {
    tip: '¡Atención, esta misión es diaria y da buenas kamas!',
    warning: (
      <>
        Las anutrof <strong>NO</strong> deben morir.
      </>
    ),
    stop: 'No hables con Kerubim antes de terminar el combate.',
  },
  stats: { xp: 'XP', kamas: 'Kamas' },
  headerWithout: 'Intoxicación profunda',
  hupeEsseCaption: 'Hupe Esse, en la Biblioteca de Astrub.',
  alignmentAsks: 'Este logro pide alcanzar el nivel 10 de un alineamiento.',
  tips: 'Intenta vencer primero al Ramán: pega de lejos y te puede quitar PA.',
}

const eggArt = (slug: string): ImageAsset => ({
  src: `/img/game/dofus/${slug}.webp`,
  width: 128,
  height: 128,
})

/** Un Dofus con guía y otro en camino, como los calcula dofusIndexView. */
export const dofusIndex: Pick<DofusIndexView, 'dofus' | 'soon'> = {
  dofus: [
    {
      name: 'Dofus Esmeralda',
      slug: 'dofus-esmeralda',
      href: '#dofus-esmeralda',
      color: '#2ecd68',
      tag: 'primordial',
      tagLabel: 'Primordial',
      work: '8 misiones en 1 logro',
      level: 'Nivel 100',
      place: dofusPlace('dofus-esmeralda'),
      steps: { title: 'El guardián de los dragohuevos', steps: [], more: 0 },
      search: 'dofus esmeralda',
    },
  ],
  soon: [{ name: 'Jyfus', slug: 'jyfus', egg: eggArt('jyfus').src, search: 'jyfus' }],
}

/**
 * Checklists del índice, como las calcula checklistEntries: la escena y el PNJ son el arte de la
 * portada (public/img/inicio).
 */
export const checklistCards: ChecklistEntry[] = [
  {
    name: 'Dofus Nebuloso',
    slug: 'checklist-nebuloso',
    state: 'published',
    href: '#checklist-nebuloso',
    egg: eggArt('dofus-esmeralda'),
    color: '#2ecd68',
    scene: ASTRUB,
    npc: MERIANA,
  },
  {
    name: 'Dofus Silvestre',
    slug: 'checklist-silvestre',
    state: 'preparing',
    href: '#checklist-silvestre',
    legacy: true,
    egg: { src: '/img/game/checklists/silvestre.webp', width: 200, height: 200 },
    color: '#b0d62d',
    scene: CROCANTERIA,
  },
  {
    name: 'Jyfus',
    slug: 'checklist-jyfus',
    state: 'preparing',
    egg: eggArt('jyfus'),
  },
]

/** La tarjeta «???» del final del índice, como la da checklistTeaser. */
export const checklistTeaserCard: ChecklistTeaser = {
  label: 'En camino',
  text: '???',
  scene: KROSMOZ,
  egg: eggArt('dofus-ebano'),
}

/** Una nota de Necesitarás de Torre: un párrafo de texto enriquecido. */
const needNote = (text: string) =>
  ({
    root: {
      type: 'root',
      format: '',
      indent: 0,
      version: 1,
      direction: 'ltr',
      children: [{ type: 'paragraph', version: 1, children: [{ type: 'text', text, version: 1 }] }],
    },
  }) as unknown as Extract<DofusNeedRow, { kind: 'note' }>['text']

type DofusNeedRow = NonNullable<
  DofusGuideView['needs']
>['groups'][number]['parts'][number]['rows'][number]

/**
 * La ficha de una guía de Dofus, como la calcula dofusGuideView: Prerrequisitos fila a fila
 * (la frase de Torre y una misión) y Necesitarás con la nota de Torre arriba, los grupos en su
 * orden, la cantidad de cada nota aparte y, en Mazmorras, un subtítulo con sus opciones. La
 * nota que Torre escribió entre los objetos sale detrás de ellos.
 */
export const dofusPrerequisites: DofusGuideView['prerequisites'] = [
  { kind: 'text', text: needNote('Nivel mínimo 120 para las últimas misiones.') },
  { kind: 'quest', label: 'La hechicera de los pantanos', href: '#la-hechicera' },
]

export const dofusNeeds: NonNullable<DofusGuideView['needs']> = {
  title: 'Necesitarás',
  note: '(no te he puesto los recursos de Incarnam porque todos se obtienen de manera artesanal)',
  groups: [
    {
      key: 'combates',
      name: 'Combates',
      parts: [
        {
          rows: [
            { kind: 'note', text: needNote('combates (solo).'), quantity: 3, combat: true },
            { kind: 'note', text: needNote('combate táctico (solo).'), quantity: 1, combat: true },
          ],
        },
      ],
    },
    {
      key: 'mazmorras',
      name: 'Mazmorras',
      parts: [
        {
          rows: [
            { kind: 'note', text: needNote('Mazmorra Rey Nidas.'), quantity: 1, dungeon: true },
          ],
        },
        {
          subtitle: '1 × Mazmorra:',
          rows: [
            { kind: 'note', text: needNote('Mazmorra Malefíscof.'), dungeon: true },
            { kind: 'note', text: needNote('Mazmorra Fraktal.'), dungeon: true },
          ],
        },
      ],
    },
    {
      key: 'recursos',
      name: 'Recursos',
      parts: [
        {
          rows: [
            { kind: 'item', item: items.intestino, quantity: 3 },
            { kind: 'note', text: needNote('Alineamiento 100 (Bonta o Brakmar).') },
            { kind: 'item', item: items.pelos, quantity: 1, note: '(o fabricarlo)' },
            { kind: 'item', item: items.ojo, quantity: 5 },
          ],
        },
      ],
    },
  ],
}

/** Un logro y sus misiones, como los da dofusGuideView. */
export const dofusAchievementPart: Extract<PartView, { kind: 'achievement' }> = {
  kind: 'achievement',
  achievement: {
    name: achievement.name,
    href: '#la-ocasion',
    disabled: false,
    icon: achievement.icon,
    quests: [
      { position: 1, level: 15, title: 'Esto hace aguas', href: '#esto-hace-aguas' },
      {
        position: 2,
        level: 20,
        title: 'Seis pies bajo tierra',
        href: '#seis-pies',
        giver: images.npcRight,
      },
      { position: 3, level: 25, title: 'El cazador cazado' },
      // Una fila de Torre que enlaza varias guías, cada trozo la suya (el Hielos).
      {
        position: 4,
        level: 40,
        title: 'La fatalidad - El destino - La rivalidad',
        links: [
          { text: 'La fatalidad', href: '#la-fatalidad' },
          { text: ' - ' },
          { text: 'El destino', href: '#el-destino' },
          { text: ' - ' },
          { text: 'La rivalidad', href: '#la-rivalidad' },
        ],
      },
    ],
  },
}

/** El paso a paso de la Piñata de pino: prosa, una captura y un paso con sus coordenadas. */
export const dofusSampleBody: DofusGuideView['body'] = {
  intro: [
    {
      kind: 'richText',
      key: 'paso-1',
      content: needNote('Allí encontrarás a Gobalden: elige las respuestas correctas.'),
    },
    {
      kind: 'image',
      key: 'paso-2',
      image: images.hupeEsse,
      alt: imageAlt.hupeEsse,
      priority: false,
    },
  ],
  steps: [
    {
      key: 'paso-3',
      coordinates: { x: 38, y: -80 },
      blocks: [{ kind: 'richText', key: 'paso-4', content: needNote('Habla con Goblepino.') }],
    },
  ],
  outro: [{ kind: 'richText', key: 'paso-5', content: needNote('Por fin obtendrás tu piñata.') }],
}

export const dofusEmptyBody: DofusGuideView['body'] = { intro: [], steps: [], outro: [] }

/** Las paradas del camino: un logro, lo que Torre enlaza que no es una misión y el paso a paso. */
export const dofusStops = pathStops(
  [
    dofusAchievementPart,
    {
      kind: 'quests',
      title: 'Prerrequisitos de misiones secundarias',
      quests: [
        {
          kind: 'link',
          position: 0,
          title: 'Logro: Cazadores cazados',
          href: '#cazadores-cazados',
          note: 'completo',
        },
      ],
    },
  ],
  { body: true },
)

/** Lo que va antes de un logro y lo que da. */
export const achievementFacts: Pick<QuestHeaderData, 'prerequisites' | 'rewards'> = {
  // Un título de una palabra solo se enlaza si lo demás son palabras de marco.
  prerequisites: [
    { label: 'Esto hace aguas', href: '#esto-hace-aguas', quest: true },
    {
      label: 'Logro: Angorafobia',
      segments: [{ text: 'Logro: ' }, { text: 'Angorafobia', href: '#angorafobia' }],
      quest: false,
    },
  ],
  // Un objeto de recompensa con enlace a su página y otro sin cantidad, con su paréntesis.
  rewards: {
    xp: { max: 102128 },
    kamas: 1105,
    items: [
      { item: items.pico, quantity: 1 },
      { item: items.purpura, quantity: 1, href: '#dofus-purpura' },
      { item: items.intestino, detail: 'para la receta' },
    ],
    notes: [],
  },
}

/**
 * «Necesitarás» de una página de logro: los tres grupos, con un objeto que nombra una nota sin
 * cantidad, una mazmorra, los kamas y lo que no es objeto ni combate («Además»).
 */
export const achievementNeeds: AchievementNeeds = {
  // Sin el Pico de tofu ni el Ojo de arakmutada, que ya copian en otras pruebas del catálogo.
  // El intestino lleva el paréntesis de su nota; el Kama de hielo es de misión, sin copia.
  items: [
    { item: items.intestino, quantity: 2, detail: 'para el elixir' },
    { item: items.pelos },
    { item: items.kamaHielo, quantity: 25, quest: true },
  ],
  tasks: [
    { quantity: 3, label: 'Combates realizables en grupo', kind: 'combat' },
    { quantity: 1, label: 'Mazmorra Malefíscof', kind: 'dungeon' },
  ],
  others: [
    { label: 'Hechizo Captura de almas' },
    {
      label: 'Terminar la misión Esto hace aguas para continuar',
      segments: [
        { text: 'Terminar la misión ' },
        { text: 'Esto hace aguas', href: '#esto-hace-aguas' },
        { text: ' para continuar' },
      ],
    },
  ],
  kamas: { quantity: 10000, by: [{ quest: 0, quantity: 10000 }] },
}

/** Las misiones comunes de un logro: la tercera, sin guía publicada. La segunda pide algo. */
export const achievementQuests: PageQuest[] = [
  {
    index: 0,
    position: 1,
    level: 15,
    title: 'Esto hace aguas',
    href: '#esto-hace-aguas',
    who: 'Hupe Esse',
    coordinates: { x: 7, y: -19 },
    needs: {
      items: [{ item: items.pelos }],
      tasks: [{ quantity: 1, label: 'Combate (solo)', kind: 'combat' }],
      others: [],
    },
  },
  {
    index: 1,
    position: 2,
    level: 20,
    title: 'Seis pies bajo tierra',
    href: '#seis-pies',
    who: 'Kerubim Crepin',
    coordinates: { x: 3, y: -17 },
    needs: { items: [{ item: items.kamaHielo, quantity: 25, quest: true }], tasks: [], others: [] },
  },
  { index: 2, position: 3, level: 25, title: 'El cazador cazado' },
]

/**
 * Las vías de un logro que se divide (El monárquico): cada una sigue la numeración de las
 * comunes (achievementQuests) y lleva lo que hay que reunir para ella.
 */
export const achievementPaths: QuestPath[] = [
  {
    name: 'Traidor',
    meta: ['2 misiones', 'Niveles 40 a 50'],
    quests: [
      {
        index: 3,
        position: 4,
        level: 40,
        path: 0,
        title: 'Info para un verdadero traidor',
        href: '#info-traidor',
      },
      { index: 4, position: 5, path: 0, level: 50, title: 'Usuwpación de Identidad' },
    ],
    needs: {
      items: [{ item: items.intestino, quantity: 2 }],
      tasks: [{ quantity: 2, label: 'Combates (solo)', kind: 'combat' }],
      others: [],
    },
  },
  {
    name: 'No traidor',
    meta: ['2 misiones', 'Niveles 40 a 50'],
    quests: [
      {
        index: 5,
        position: 4,
        path: 1,
        level: 40,
        title: 'Emisario del rey',
        href: '#emisario-del-rey',
      },
      { index: 6, position: 5, path: 1, level: 50, title: 'El Pwíncipe' },
    ],
    needs: {
      items: [{ item: items.purpura, quantity: 1 }],
      tasks: [{ quantity: 7, label: 'Combates (solo)', kind: 'combat' }],
      others: [],
    },
  },
]

/** Todas, en el orden de la lista. */
export const achievementAll: PageQuest[] = [
  ...achievementQuests,
  ...achievementPaths.flatMap((path) => path.quests),
]

/** Un logro de alineamiento: las misiones de cada ciudad, con el número que les da Torre. */
export const achievementCities: QuestPath[] = (['bonta', 'brakmar'] as const).map((city, path) => ({
  name: path === 0 ? 'Bonta' : 'Brakmar',
  city,
  meta: ['2 misiones', 'Niveles 31 a 32'],
  quests: (path === 0
    ? ['Entrenamiento con Tarche', 'La camarera Doña Claudia']
    : ['El loco entrechocar de las armas', 'El profesional']
  ).map((title, i) => ({
    index: path * 2 + i,
    position: i + 1,
    level: 31 + i,
    path,
    title,
    href: `#${city}-${i + 1}`,
    who: path === 0 ? 'Amayiro' : 'Oto Mustam',
    coordinates: path === 0 ? { x: -32, y: -57 } : { x: -25, y: 33 },
  })),
  needs: { items: [], tasks: [], others: [] },
}))

/** Zonas del índice de metalogros: con su personaje, solo con el icono de su primer logro y
 * apagada, sin nada publicado. */
const zone = (z: Partial<IndexZone> & Pick<IndexZone, 'name' | 'anchor'>): IndexZone => ({
  aliases: [],
  preparing: false,
  off: false,
  count: '7 logros',
  counts: '7 logros · 50 misiones',
  achievements: [],
  guides: [],
  ...z,
})

export const metalogroTiles: IndexZone[] = [
  zone({ name: 'Astrub', anchor: 'cat-astrub', art: images.npcRight, levels: [1, 60] }),
  zone({ name: 'General', anchor: 'cat-general', icon: achievement.icon, count: '2 logros' }),
  zone({
    name: 'Misiones de templo',
    anchor: 'cat-templo',
    icon: achievement.icon,
    off: true,
    preparing: true,
    count: '',
  }),
]

/** Los logros de una zona, en filas: uno con enlace y otro En preparación. */
export const metalogroRows: IndexAchievement[] = [
  {
    name: 'La ocasión hace al ladrón',
    href: '#logro',
    meta: '3 misiones · Nivel 15 a 25',
    off: false,
    icon: achievement.icon,
  },
  { name: 'La gran biblioteca', meta: '1 misión · Nivel 25', off: true, icon: achievement.icon },
]

/** Un logro de alineamiento, desplegado: las misiones de la ciudad elegida. */
export const metalogroCities: IndexAchievement[] = [
  {
    name: 'En guardia',
    href: '#logro',
    meta: '',
    off: false,
    icon: achievement.icon,
    cities: achievementCities.map(({ city, quests }) => ({
      city: city!,
      meta: 'Misiones 1 a 2',
      quests: quests.map(({ position, title, href }) => ({
        number: position,
        title,
        ...(href && { href }),
      })),
    })),
  },
]

/** La misión de clase: se toca una y sale la suya. */
export const metalogroClasses: ClassQuest[] = BREEDS.map(({ slug, name }) => ({
  slug,
  name,
  title: 'Tarot, cuéntamelo',
  href: `#clase-${slug}`,
}))

/** Las guías sueltas de una zona con muchas, con su nivel y cada cuánto se repiten. */
export const metalogroGuides: IndexZone = zone({
  name: 'Alineamiento',
  anchor: 'cat-alineamiento',
  achievements: metalogroRows,
  guides: [
    'Entrenamiento con Tarche',
    'Pan para los valientes',
    'Esto hace aguas',
    'Seis pies bajo tierra',
    'El cazador cazado',
    'Intoxicación profunda',
    'La ocasión hace al ladrón',
    'Un encargo en Astrub',
    'Ron marino',
    'Trofeo de caza',
    'El safari de almas jaras',
    'El forjador de leyenda',
    'Aprendizaje escudero',
  ].map((name, index) => ({
    name,
    href: `#guia-${index + 1}`,
    meta: `Nivel ${20 + index * 10}${index % 3 ? '' : ' · Diaria'}`,
  })),
})
