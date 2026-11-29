import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { closesOf, parseProgression } from '../../scripts/import/checklists/progression'
import { stepSegments, toProgressionDraft } from '../../scripts/import/checklists/progression-draft'
import type { GameData } from '../../scripts/import/checklists/progression-game'

// La checklist de progresión, del Markdown de docs/research a lo que se importa: el texto de
// cada paso tal cual, sus tramos, sus Dofus y los pasos que cierra.

const markdown = readFileSync(
  path.join(__dirname, '../../docs/research/checklist-progresion-1-200.md'),
  'utf8',
)
const doc = parseProgression(markdown)

describe('parseProgression sobre el Markdown de la checklist', () => {
  it('el nombre es el título y la descripción, el último párrafo de la entrada, sin cifras', () => {
    expect(doc.name).toBe('Checklist de progresión: del nivel 1 al 200 con todos los dofus')
    expect(doc.description).toMatch(/^Skyzio da el esqueleto por nivel\./)
    expect(doc.description).not.toMatch(/\d/)
  })

  it('trescientos pasos en orden, cada uno con su nivel y su zona', () => {
    expect(doc.steps).toHaveLength(300)
    expect(doc.steps.map((step) => step.n)).toEqual(doc.steps.map((_, index) => index + 1))
    expect(doc.steps[0]).toMatchObject({
      n: 1,
      zone: 'Niv. 1 · Incarnam',
      text: 'Logro «En marcha hacia la aventura» con Ganymed, de «Respuestas para todo» a «Destino Astrub».',
    })
  })

  it('el texto va tal cual: sin la casilla ni el número, y la negrita sin asteriscos', () => {
    const line = markdown.split('\n').find((row) => row.includes('**007**'))!
    const step = doc.steps[6]
    expect(step.text).toBe(
      'Logro «Un ciudadano modelo» con la Enviada de los Doce, incluidas «Consejo de clase» y una misión de clase. Dofus: Dofawa.',
    )
    expect(line.endsWith(`${step.text.replace('Dofus: Dofawa.', '**Dofus: Dofawa.**')}`)).toBe(true)
    for (const each of doc.steps) expect(each.text).not.toContain('*')
  })

  it('cada «## Nivel …» abre un tramo en su primer paso, con su párrafo de entrada si lo tiene', () => {
    const sections = doc.steps.filter((step) => step.section)
    expect(sections.map((step) => step.section!.title)).toEqual(
      markdown
        .split('\n')
        .filter((line) => line.startsWith('## Nivel '))
        .map((line) => line.slice(3)),
    )
    expect(doc.steps[0].section).toEqual({ title: 'Nivel 1 a 20 · Incarnam' })
    expect(sections.at(-1)!.section!.intro).toMatch(/^Este tramo sigue el orden/)
  })

  it('los Dofus del paso salen de «Dofus: …», también dos en el mismo paso', () => {
    expect(doc.steps[6].dofus).toEqual(['Dofawa'])
    const two = doc.steps.find((step) => step.dofus.length === 2)!
    expect(two.dofus).toEqual(['Dofus de los hielos', 'Dofus plateado centelleante'])
    expect(doc.steps.flatMap((step) => step.dofus)).toContain('Dofus zanahowia')
  })

  it('los prerrequisitos: los requisitos por clase, las tareas de toda la partida y los avisos', () => {
    const { intro, groups, notes } = doc.prerequisites
    expect(intro).toBe(
      'La checklist de Torre da por hechos estos requisitos, que conviene ir cerrando:',
    )
    expect(groups.map((group) => group.title)).toEqual([
      'Logros',
      'Misión',
      'Hechizos',
      'Oficios',
      'Tareas que van contigo toda la partida',
    ])
    expect(groups[0].rows.map((row) => row.text)).toEqual([
      '«Primeriza»',
      '«Cazamonturas»',
      '«Con bases sólidas»',
    ])
    expect(groups[3].rows.map((row) => row.text)).toEqual([
      'fabricante y escultor a nivel 10',
      'ganadero a 20',
      'manitas a 30',
      'minero y alquimista a 40',
      'campesino a 100 (campesino o alquimista a 200)',
    ])
    expect(groups[4].rows).toHaveLength(5)
    const keys = groups.flatMap((group) => group.rows.map((row) => row.key))
    expect(new Set(keys).size).toBe(keys.length)
    expect(notes.map((note) => note.title)).toEqual(['Cómo leerla', 'Quedan fuera'])
  })

  it('dice qué párrafos de la entrada no van a la checklist', () => {
    expect(doc.leftOut).toContain('Borrador del 2026-11-29. Une dos rutas:')
    expect(doc.leftOut).toContain('No tienen número porque se avanzan en segundo plano:')
  })
})

describe('closesOf', () => {
  it('los pasos que cierra, uno o varios', () => {
    expect(closesOf('Cierra el 065.')).toEqual({ closes: [65], partial: [] })
    expect(closesOf('Cierra el 123, el 124 y el 125.')).toEqual({
      closes: [123, 124, 125],
      partial: [],
    })
    expect(closesOf('Mirador: cierra el 263 y el 273.')).toEqual({
      closes: [263, 273],
      partial: [],
    })
  })

  it('lo que cierra a medias no lo termina: queda aparte', () => {
    expect(closesOf('Cierra el 120 («Pájaro de mal agüero») y el 128.')).toEqual({
      closes: [128],
      partial: [120],
    })
    expect(closesOf('Cierra el 246 salvo «Misión solución».')).toEqual({
      closes: [],
      partial: [246],
    })
    expect(closesOf('Cierra «Frankenstruz» del 120.')).toEqual({ closes: [], partial: [] })
  })
})

describe('stepSegments', () => {
  it('la frase de la parada es un «Detente aquí»; el resto, texto, y juntos dan el texto entero', () => {
    const text = 'Logro «A». En «B», para delante del jefe. Lee bien los diálogos. Otra frase.'
    const segments = stepSegments(
      text,
      [{ quest: 7, objective: 2, later: true, text: 'En «B», para delante del jefe.' }],
      () => 'B',
    )
    expect(segments).toEqual([
      { kind: 'plain', text: 'Logro «A».' },
      {
        kind: 'stop',
        text: 'En «B», para delante del jefe.',
        quest: 7,
        stopObjective: 2,
        later: true,
      },
      { kind: 'plain', text: 'Lee bien los diálogos. Otra frase.' },
    ])
    expect(segments.map((segment) => segment.text).join(' ')).toBe(text)
  })

  it('dos paradas en la misma frase van en un solo «Detente aquí»', () => {
    const text = '«A» y «B» hasta el jefe.'
    expect(
      stepSegments(
        text,
        [
          { quest: 1, objective: 3, later: true, text },
          { quest: 2, objective: 1, later: false, text },
        ],
        String,
      ),
    ).toEqual([
      {
        kind: 'stop',
        text,
        quest: 1,
        stopObjective: 3,
        later: true,
        more: [{ quest: 2, stopObjective: 1 }],
      },
    ])
  })
})

describe('toProgressionDraft', () => {
  const game = {
    quests: new Map([
      [
        10,
        { dofusId: 10, name: 'X', achievement: null, criterion: null, objectives: [], needs: [] },
      ],
    ]),
    achievements: new Map(),
    monsters: new Map(),
    npcs: new Map(),
    items: new Map(),
    dungeons: new Map(),
    bonta: new Map(),
    series: [],
    souls: new Map(),
  } satisfies GameData

  it('cada paso con su clave, su texto, su zona, su tramo, sus Dofus y sus cierres, sin prerrequisitos', () => {
    const links = new Map([[1, { quests: [], achievements: [], bosses: [7], npc: 9 }]])
    const anchors = {
      steps: new Map([
        [
          1,
          {
            quests: [{ quest: 10, kind: 'take' as const }],
            stops: [],
            achievements: [{ achievement: 50, mode: 'all' as const, on: [] }],
            spans: [],
          },
        ],
      ]),
      report: {
        unresolvedStops: [],
        outOfOrder: [],
        textOnly: [],
        unfinished: [],
        closesNothing: [],
      },
    }
    // Sin numeración nueva, la clave de cada paso es su número.
    const keys = new Map(doc.steps.map((step) => [step.n, step.n]))
    const draft = toProgressionDraft({
      doc,
      links: { links, unresolved: [], textOnly: [], deferred: [] },
      anchors,
      keys,
      game,
    })

    expect(draft).toMatchObject({
      slug: 'checklist-progresion',
      name: doc.name,
      description: doc.description,
      order: 6,
      prerequisites: { intro: '', groups: [], notes: [], needs: [] },
      completedBy: [],
    })
    expect(draft).not.toHaveProperty('legacy')
    expect(draft.steps).toHaveLength(300)
    expect(draft.steps[0]).toMatchObject({
      legacyNumber: 1,
      segments: [{ kind: 'plain', text: doc.steps[0].text }],
      zone: 'Niv. 1 · Incarnam',
      section: { title: 'Nivel 1 a 20 · Incarnam' },
      quests: [{ quest: 10, kind: 'take', note: null, optionalDoneBy: null }],
      achievements: [{ achievement: 50, mode: 'all', on: [] }],
      bosses: [7],
      figure: { npc: 9, art: null, role: '' },
    })
    expect(draft.steps[1]).not.toHaveProperty('section')
    expect(draft.steps.map((step) => step.legacyNumber)).toEqual(doc.steps.map((step) => step.n))
    // «Cierra el N» va por la clave del paso N, como el legacyNumber que resuelve load.ts.
    const closing = doc.steps.find((step) => step.closes.length > 0)!
    expect(draft.steps[closing.n - 1].closes).toEqual(closing.closes.map((n) => keys.get(n)))
  })
})
