// La checklist de progresión (docs/research/checklist-progresion-1-200.md) leída del Markdown,
// sin tocar la base: su nombre, su descripción, los prerrequisitos que caben en el modelo, los
// tramos («## Nivel 1 a 20 · Incarnam») y un paso por cada línea «- [ ] **NNN** · Niv. X · Zona.
// texto». El texto de cada paso va tal cual, sin el número ni la casilla; solo se quitan los
// asteriscos de la negrita, que en la página saldrían como asteriscos.
import { slugify } from '@/lib/dofusdb/map-quest'

export interface ProgressionSection {
  title: string
  intro?: string
}

export interface ProgressionStep {
  /** El número del paso en el Markdown (001 → 1). */
  n: number
  /** «Niv. 1 · Incarnam»: el nivel y la zona, que la lista enseña bajo el nombre del paso. */
  zone: string
  text: string
  /** Los Dofus que da el paso («**Dofus: A y B.**»), por el nombre de su objeto. */
  dofus: string[]
  /** Los pasos que también termina («Cierra el 065»); los que cierra a medias no van. */
  closes: number[]
  /** Lo que cierra a medias («Cierra el 120 («…»)», «Cierra el 246 salvo…»): se informa. */
  partialCloses: number[]
  /** El tramo que abre, si es el primer paso de uno. */
  section?: ProgressionSection
}

export interface ProgressionDoc {
  name: string
  description: string
  prerequisites: {
    intro: string
    groups: { title: string; rows: { key: string; text: string }[] }[]
    notes: { title: string; text: string }[]
  }
  steps: ProgressionStep[]
  /** Los párrafos de la introducción que no caben en la ficha ni en los prerrequisitos. */
  leftOut: string[]
}

const STEP = /^- \[ \] \*\*(\d{3})\*\* · (Niv\. [^·]+?) · (.+?)\. (.+)$/
const DOFUS = /\*\*Dofus: ([^*]+?)\.?\*\*/g
const READING = 'Cómo leerla'
const TASKS = 'Tareas que van contigo toda la partida'
const REQUIREMENTS = 'da por hechos estos requisitos'
const LEFT_OUT = 'Quedan fuera'

const unbold = (text: string) => text.replace(/\*\*([^*]+)\*\*/g, '$1')

/** «A, B y C» → [A, B, C]. */
const listItems = (text: string) =>
  text
    .split(/, (?:y )?| y /)
    .map((item) => item.trim())
    .filter(Boolean)

/** Los pasos que cierra un paso: «Cierra el 123, el 124 y el 125». */
export function closesOf(text: string): { closes: number[]; partial: number[] } {
  const closes: number[] = []
  const partial: number[] = []
  for (const match of text.matchAll(/[Cc]ierra (el \d{3}[^.]*)/g)) {
    let rest = match[1]
    const found: { n: number; partial: boolean }[] = []
    for (;;) {
      const item = /^(?:, | y )?el (\d{3})( \(«[^»]+»\))?/.exec(rest)
      if (!item) break
      found.push({ n: Number(item[1]), partial: Boolean(item[2]) })
      rest = rest.slice(item[0].length)
    }
    // «Cierra el 246 salvo «Misión solución»», «Cierra el 192 en el alineamiento»: a medias.
    const last = found.at(-1)
    if (last && /^ (salvo|en) /.test(rest)) last.partial = true
    for (const { n, partial: half } of found) (half ? partial : closes).push(n)
  }
  return { closes, partial }
}

/** Los requisitos que da por hechos, un grupo por cada clase: logros, misión, hechizos, oficios. */
function requirementGroups(paragraph: string) {
  const [, list = ''] = paragraph.split(/: (.*)/s)
  const body = list.replace(/\.$/, '')
  const parts = body.split(
    /, (?:y )?(?=(?:los|la|las|el) (?:logros?|misión|misiones|hechizos?|oficios?)\b)/,
  )
  return parts.flatMap((part) => {
    const head = /^(?:los|la|las|el) (logros?|misión|misiones|hechizos?|oficios?) (.*)$/.exec(part)
    if (!head) return []
    const [, kind, rest] = head
    const title = kind[0].toLocaleUpperCase('es') + kind.slice(1)
    // Los oficios llevan su nivel, «minero y alquimista a 40»: se parten solo por las comas.
    const items = /^oficio/.test(kind)
      ? rest.split(/, (?:y )?/).map((item) => item.trim())
      : /^misi/.test(kind)
        ? [rest]
        : listItems(rest)
    return [
      {
        title,
        rows: items.map((text) => ({
          key: `${slugify(kind)}-${slugify(text)}`.slice(0, 60),
          text,
        })),
      },
    ]
  })
}

export function parseProgression(markdown: string): ProgressionDoc {
  const lines = markdown.split('\n')
  const name = lines
    .find((line) => line.startsWith('# '))
    ?.slice(2)
    .trim()
  if (!name) throw new Error('El Markdown no tiene título (# …)')

  // Los bloques: la introducción (antes del primer ##) y cada ## con sus párrafos y viñetas.
  type Block = { heading: string | null; paragraphs: string[]; bullets: string[]; steps: string[] }
  const blocks: Block[] = [{ heading: null, paragraphs: [], bullets: [], steps: [] }]
  for (const line of lines) {
    if (line.startsWith('# ')) continue
    if (line.startsWith('## ')) {
      blocks.push({ heading: line.slice(3).trim(), paragraphs: [], bullets: [], steps: [] })
      continue
    }
    const block = blocks.at(-1)!
    if (line.startsWith('- [ ] ')) block.steps.push(line)
    else if (line.startsWith('- ')) block.bullets.push(line.slice(2).trim())
    else if (line.trim()) block.paragraphs.push(line.trim())
  }

  const intro = blocks[0]
  const description = intro.paragraphs.at(-1) ?? ''
  const leftOut = [
    ...intro.paragraphs.slice(0, -1),
    ...intro.bullets.map((bullet) => `- ${bullet}`),
  ]

  const groups: ProgressionDoc['prerequisites']['groups'] = []
  const notes: ProgressionDoc['prerequisites']['notes'] = []
  let prerequisitesIntro = ''
  const steps: ProgressionStep[] = []

  for (const block of blocks.slice(1)) {
    if (block.steps.length === 0) {
      if (block.heading === READING) {
        notes.push({ title: READING, text: block.bullets.join(' ') })
        leftOut.push(...block.paragraphs)
        continue
      }
      if (block.heading === TASKS) {
        groups.push({
          title: TASKS,
          rows: block.bullets.map((text) => ({
            key: `tarea-${slugify(text).split('-').slice(0, 6).join('-')}`,
            text,
          })),
        })
        for (const paragraph of block.paragraphs) {
          if (paragraph.includes(REQUIREMENTS)) {
            prerequisitesIntro = `${paragraph.split(': ')[0]}:`
            groups.unshift(...requirementGroups(paragraph))
          } else if (paragraph.startsWith(LEFT_OUT)) {
            notes.push({ title: LEFT_OUT, text: paragraph })
          } else leftOut.push(paragraph)
        }
        continue
      }
      throw new Error(`Apartado sin pasos que no se sabe leer: ${block.heading}`)
    }

    const section: ProgressionSection = {
      title: block.heading!,
      ...(block.paragraphs.length > 0 && { intro: block.paragraphs.join(' ') }),
    }
    block.steps.forEach((line, index) => {
      const match = STEP.exec(line)
      if (!match) throw new Error(`Paso que no se sabe leer: ${line}`)
      const [, number, level, zone, raw] = match
      const n = Number(number)
      if (n !== steps.length + 1) throw new Error(`El paso ${number} va fuera de orden`)
      const dofus = [...raw.matchAll(DOFUS)].flatMap((found) => found[1].split(' y '))
      const { closes, partial } = closesOf(raw)
      steps.push({
        n,
        zone: `${level} · ${zone}`,
        text: unbold(raw),
        dofus: dofus.map((item) => item.trim()),
        closes,
        partialCloses: partial,
        ...(index === 0 && { section }),
      })
    })
  }

  return {
    name,
    description,
    prerequisites: { intro: prerequisitesIntro, groups, notes },
    steps,
    leftOut,
  }
}
