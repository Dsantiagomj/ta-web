import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { closesOf, parseProgression } from '../../scripts/import/checklists/progression'
import { stepSegments, toProgressionDraft } from '../../scripts/import/checklists/progression-draft'
import type { GameData } from '../../scripts/import/checklists/progression-game'
import { parseNumbering } from '../../scripts/import/checklists/progression-numbering'

// La checklist de progresión, del Markdown de docs/research a lo que se importa: el texto de
// cada paso tal cual, sus tramos, sus Dofus, los pasos que cierra y su clave estable. Sin
// prerrequisitos: la ruta empieza en el nivel 1.

const research = path.join(__dirname, '../../docs/research')
const markdown = readFileSync(path.join(research, 'checklist-progresion-1-200.md'), 'utf8')
const doc = parseProgression(markdown)
const numbering = parseNumbering(
  readFileSync(path.join(research, 'checklist-progresion-numeracion.json'), 'utf8'),
  doc.steps.length,
)

describe('parseProgression sobre el Markdown de la checklist', () => {
  it('el nombre es el título y la descripción, el último párrafo de la entrada, sin cifras', () => {
    expect(doc.name).toBe('Checklist de progresión: del nivel 1 al 200 con todos los dofus')
    expect(doc.description).toMatch(/^Skyzio da el esqueleto por nivel\./)
    expect(doc.description).not.toMatch(/\d/)
  })

  it('trescientos pasos en orden, cada uno con su nivel y su zona', () => {
    expect(doc.steps).toHaveLength(300)
    expect(doc.steps.map((step) => step.n)).toEqual(doc.steps.map((_, index) => index + 1))
    expect(doc.steps[0]).toMatchObject({ n: 1, zone: 'Niv. 1 · Incarnam' })
    expect(doc.steps[0].text).toMatch(/^Logro «En marcha hacia la aventura» con Ganymed/)
  })

  it('el texto va tal cual: sin la casilla ni el número, y la negrita sin asteriscos', () => {
    const line = markdown.split('\n').find((row) => row.includes('**007**'))!
    const step = doc.steps[6]
    expect(step.text).toMatch(/Dofus: Dofawa\.$/)
    expect(line.endsWith(step.text.replace('Dofus: Dofawa.', '**Dofus: Dofawa.**'))).toBe(true)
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
    expect(doc.steps[0].section).toMatchObject({ title: 'Nivel 1 a 20 · Incarnam' })
    expect(doc.steps[0].section!.intro).toMatch(/^La ruta empieza en el nivel 1/)
    expect(sections.at(-1)!.section!.intro).toMatch(/^Este tramo sigue el orden/)
  })

  it('los Dofus del paso salen de «Dofus: …», también dos en el mismo paso', () => {
    expect(doc.steps[6].dofus).toEqual(['Dofawa'])
    const two = doc.steps.find((step) => step.dofus.length === 2)!
    expect(two.dofus).toEqual(['Dofus de los hielos', 'Dofus plateado centelleante'])
    expect(doc.steps.flatMap((step) => step.dofus)).toContain('Dofus zanahowia')
  })

  it('no tiene prerrequisitos: un apartado sin pasos no se sabe leer', () => {
    expect(markdown).not.toMatch(/^## (?!Nivel )/m)
    expect(() =>
      parseProgression(
        '# Ruta\n\nEntrada.\n\n## Tareas\n\n- Algo\n\n## Nivel 1\n\n- [ ] **001** · Niv. 1 · Incarnam. Texto.\n',
      ),
    ).toThrow('Apartado sin pasos: Tareas')
  })

  it('dice qué párrafos de la entrada no van a la checklist', () => {
    expect(doc.leftOut).toContain('Borrador del 2026-11-29. Une dos rutas:')
  })
})

describe('la numeración de la checklist', () => {
  it('cada paso tiene su clave: la de su número al importarse la primera vez, o una nueva desde 301', () => {
    const keys = numbering.map((row) => row.key)
    expect(new Set(keys).size).toBe(300)
    for (const row of numbering) {
      expect(row.from[0] === row.key || row.key > 300).toBe(true)
    }
  })

  it('un paso fusionado deja de existir: su número antiguo solo sale en el `from` del que lo recibe', () => {
    const merged = numbering.flatMap((row) => row.from.slice(1))
    const kept = new Set(numbering.filter((row) => row.key <= 300).map((row) => row.key))
    for (const old of merged) expect(kept.has(old)).toBe(false)
    // 300 pasos ahora: los que se partieron compensan los que se fusionaron.
    expect(numbering.filter((row) => row.key > 300)).toHaveLength(merged.length)
  })
})

describe('las referencias entre pasos', () => {
  const references = doc.steps.flatMap((step) =>
    [
      ...step.text.matchAll(
        /\b(?:[Cc]ierra el|el|del|paso|pasos|en el|antes del)\s(\d{3})\b|\((\d{3})\)|\bpasos \d{3} a (\d{3})\b/g,
      ),
    ].map((match) => ({
      from: step.n,
      n: Number(match[1] ?? match[2] ?? match[3]),
      at: match.index,
    })),
  )

  it('todas apuntan a un paso que existe', () => {
    expect(references.length).toBeGreaterThan(50)
    for (const { from, n } of references) {
      expect({ from, n, exists: n >= 1 && n <= 300 }).toEqual({ from, n, exists: true })
    }
  })

  it('«Cierra el N» apunta a un paso anterior que se deja algo a medias', () => {
    const halfway = /\bhasta\b|\bpiden?\b|\bpara delante del?\b|\bsigue hasta\b/
    for (const step of doc.steps) {
      for (const n of [...step.closes, ...step.partialCloses]) {
        expect({ from: step.n, n, before: n < step.n }).toEqual({ from: step.n, n, before: true })
        expect({ from: step.n, n, halfway: halfway.test(doc.steps[n - 1].text) }).toEqual({
          from: step.n,
          n,
          halfway: true,
        })
      }
    }
  })

  it('«X» (paso N), «Cierra el N («X»)» y «X» (N): el paso N nombra a X', () => {
    const pattern = /«([^«»]+)»,? \((?:paso )?(\d{3})\)|[Cc]ierra el (\d{3}) \(«([^«»]+)»\)/g
    let checked = 0
    for (const step of doc.steps) {
      for (const match of step.text.matchAll(pattern)) {
        const name = match[1] ?? match[4]
        const n = Number(match[2] ?? match[3])
        expect({
          from: step.n,
          n,
          name,
          named: doc.steps[n - 1].text.includes(`«${name}»`),
        }).toEqual({ from: step.n, n, name, named: true })
        checked += 1
      }
    }
    expect(checked).toBeGreaterThan(5)
  })
})

describe('closesOf', () => {
  it('los pasos que cierra, uno o varios, también en minúscula', () => {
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
    const keys = new Map(numbering.map((row) => [row.step, row.key]))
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
      quests: [{ quest: 10, kind: 'take', note: null, optionalDoneBy: null }],
      achievements: [{ achievement: 50, mode: 'all', on: [] }],
      bosses: [7],
      figure: { npc: 9, art: null, role: '' },
    })
    expect(draft.steps[1]).not.toHaveProperty('section')
    expect(draft.steps.map((step) => step.legacyNumber)).toEqual(numbering.map((row) => row.key))
    // «Cierra el N» va por la clave del paso N, como el legacyNumber que resuelve load.ts.
    const closing = doc.steps.find((step) => step.closes.length > 0)!
    expect(draft.steps[closing.n - 1].closes).toEqual(closing.closes.map((n) => keys.get(n)))
  })
})
