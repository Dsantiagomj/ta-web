import { describe, expect, it } from 'vitest'

import { combine } from '@/lib/dofus-import/combine'
import { openCatalog, type ReadingData } from '@/lib/dofus-import/catalog'
import { closest, nameIndex, normalize } from '@/lib/dofus-import/names'
import { prepare, scaleFor } from '@/lib/dofus-import/prepare'
import { readLines, type Line, type Pixel } from '@/lib/dofus-import/read'

// Lo que entiende una captura de Dofus, desde las líneas que da el lector de texto: sin navegador
// ni Tesseract. Las posiciones imitan la ventana del juego a 2000 px de ancho.

const KROSMOZ = 23
const WORLD = 4
const DATA: ReadingData = {
  quests: [
    [1, 'El fin del reinado', KROSMOZ, 6, []],
    [2, 'Barnabé en el espacio', KROSMOZ, 15, [1]],
    [3, 'La vuelta al mundo', WORLD, 20, []],
    [4, 'La vuelta al mundo', KROSMOZ, 40, []],
    [5, 'Las primeras impresiones son engañosas', KROSMOZ, 20, []],
    [6, 'El amo de las llaves', WORLD, 30, [3]],
    [7, 'Ofrenda a Yopuka', WORLD, 10, []],
  ],
  achievements: [
    [100, 'En guardia', 45, [6], []],
    [101, 'Verde esmeralda', 46, [5], [100]],
    [102, 'Azul turquesa', 46, [7], []],
  ],
  achievementCategories: { 45: 'Astrub', 46: 'Dofus' },
}
const catalog = openCatalog(DATA)
/** Los nombres de las categorías de misiones son los del juego (quest-categories.ts). */
const nameOf = (id: number) => catalog.questCategoryNames.get(id)!

const GOLD: Pixel = [220, 170, 90]
const WHITE: Pixel = [200, 200, 195]
const GREEN: Pixel = [46, 61, 35]
const GREY: Pixel = [51, 46, 42]

/** Un texto en su sitio, con una palabra por cada trozo separado por espacios. */
function at(text: string, x0: number, y0: number, height = 20): Line {
  let x = x0
  const words = text.split(' ').map((t) => {
    const word = { text: t, x0: x, y0, x1: x + t.length * 10, y1: y0 + height }
    x = word.x1 + 8
    return word
  })
  return { text, x0, y0, x1: words.at(-1)!.x1, y1: y0 + height, words }
}

/** Una captura: sus líneas y de qué color es cada caja. */
function shot(parts: { line: Line; color?: Pixel }[]) {
  const painted = parts.filter((part) => part.color)
  const pixel = (x: number, y: number): Pixel =>
    painted.find(
      ({ line }) => x >= line.x0 - 40 && x <= line.x1 + 40 && y >= line.y0 - 4 && y <= line.y1 + 4,
    )?.color ?? GREY
  return readLines(
    parts.map((part) => part.line),
    pixel,
    2000,
    catalog,
  )
}

const tabs = (done: Pixel, open: Pixel) => [
  { line: at('En', 460, 100), color: open },
  { line: at('proceso (69)', 500, 100), color: open },
  { line: at('Terminadas (501)', 700, 100), color: done },
]
const row = (name: string, level: string, y: number) => [
  { line: at(name, 520, y) },
  { line: at(level, 1000, y) },
]

describe('los nombres', () => {
  it('iguala tildes, mayúsculas y signos', () => {
    expect(normalize('¡Bien velludo, KERUBÍM!')).toBe('bien velludo kerubim')
  })

  it('encuentra el nombre aunque el lector falle una letra, y no inventa', () => {
    const index = nameIndex(DATA.quests.map(([id, name]) => ({ id, name })))
    expect(closest('Bamabé en el espacio', index)?.found.map((q) => q.id)).toEqual([2])
    expect(closest('Una misión que no existe', index)).toBeNull()
    expect(closest('El', index)).toBeNull()
  })
})

describe('las misiones terminadas', () => {
  it('lee cada fila con su nivel y cuántas hay en total', () => {
    const read = shot([
      ...tabs(GOLD, WHITE),
      { line: at(`${nameOf(KROSMOZ)} (13)`, 470, 150) },
      ...row('El fin del reinado', 'Niv.6', 200),
      ...row('Barnabé en el espacio', 'Niv.15-200', 240),
    ])
    expect(read).toMatchObject({ kind: 'quests', total: 501 })
    if (read.kind !== 'quests') throw new Error('no son misiones')
    expect(read.issue).toBeUndefined()
    expect(read.rows.map(({ id, sure, level }) => ({ id, sure, level }))).toEqual([
      { id: 1, sure: true, level: 6 },
      { id: 2, sure: true, level: 15 },
    ])
    expect(read.groups).toMatchObject([{ category: KROSMOZ, count: 13 }])
  })

  it('no cuenta la pestaña «En proceso»', () => {
    const read = shot([...tabs(WHITE, GOLD), ...row('El fin del reinado', 'Niv.6', 200)])
    expect(read).toMatchObject({ kind: 'quests', issue: 'in-progress', rows: [], total: null })
  })

  it('pregunta cuando no se ve la pestaña', () => {
    const read = shot(row('El fin del reinado', 'Niv.6', 200))
    expect(read).toMatchObject({ kind: 'quests', issue: 'no-tab' })
  })

  it('distingue dos misiones con el mismo nombre por su grupo', () => {
    const read = shot([
      ...tabs(GOLD, WHITE),
      { line: at(`${nameOf(WORLD)} (74)`, 470, 150) },
      ...row('La vuelta al mundo', 'Niv.20', 200),
    ])
    expect(read.kind === 'quests' && read.rows[0]).toMatchObject({ id: 3, sure: true })
  })

  it('no lee el seguimiento de misiones, a la izquierda de la lista', () => {
    const read = shot([
      ...tabs(GOLD, WHITE),
      { line: at(`${nameOf(KROSMOZ)} (13)`, 470, 150) },
      { line: at('El amo de las llaves', 40, 200) },
      { line: at('Niv.6', 1000, 200) },
    ])
    expect(read.kind === 'quests' && read.rows[0]?.id).toBeUndefined()
  })

  it('un nombre a medias queda por revisar o sin nombre, nunca seguro', () => {
    const read = shot([...tabs(GOLD, WHITE), ...row('El fxn dol reixado', 'Niv.90', 200)])
    expect(read.kind === 'quests' && read.rows[0]?.sure).toBe(false)
  })
})

describe('los logros', () => {
  const header = (character: Pixel, account: Pixel) => [
    { line: at('Personaje', 900, 100), color: character },
    { line: at('Cuenta', 1100, 100), color: account },
  ]

  it('solo cuenta los de tarjeta verde', () => {
    const read = shot([
      ...header(GOLD, WHITE),
      { line: at('En guardia', 900, 200), color: GREEN },
      { line: at('Azul turquesa', 900, 300), color: GREY },
    ])
    expect(read.kind === 'achievements' && read.rows.map(({ id, done }) => [id, done])).toEqual([
      [100, true],
      [102, false],
    ])
  })

  it('no cuenta los de toda la cuenta', () => {
    const read = shot([...header(WHITE, GOLD), { line: at('En guardia', 900, 200), color: GREEN }])
    expect(read).toMatchObject({ kind: 'achievements', issue: 'account', rows: [] })
  })

  it('una categoría de MISIONES al 100 % está entera; otra con el mismo nombre, no', () => {
    const read = shot([
      ...header(GOLD, WHITE),
      { line: at('MAZMORRAS 40%', 100, 200) },
      { line: at('Dofus 100%', 120, 240) },
      { line: at('MISIONES 60%', 100, 280) },
      { line: at('Astrub 100%', 120, 320) },
    ])
    expect(read.kind === 'achievements' && read.complete).toEqual([45])
  })
})

it('otra imagen no se reconoce', () => {
  expect(shot([{ line: at('Una foto cualquiera', 100, 100) }])).toEqual({ kind: 'unknown' })
})

describe('juntar las capturas', () => {
  const quests = (over: object) => ({
    kind: 'quests' as const,
    rows: [],
    groups: [],
    total: null,
    ...over,
  })
  const box = { x0: 0, y0: 0, x1: 1, y1: 1 }
  const read = (id: number, sure = true) => ({ id, sure, text: '', level: 1, score: 1, box })

  it('dice por qué marca cada misión', () => {
    const result = combine(
      [
        quests({ rows: [read(2)], total: 501 }),
        { kind: 'achievements', rows: [{ id: 101, done: true }], complete: [] },
      ],
      catalog,
    )
    // 2 leída y 1 antes que ella; el logro 101 trae la 5 y pide el 100, que trae la 6 y la 3.
    expect(Object.fromEntries(result.quests)).toEqual({
      2: 'read',
      1: 'before',
      5: 'achievement',
      6: 'achievement',
      3: 'before',
    })
    expect(result.total).toBe(501)
    expect([...result.achievements].sort()).toEqual([100, 101])
  })

  it('un grupo con todas las suyas las marca todas; uno a medias, ninguna', () => {
    const all = combine([quests({ groups: [{ category: KROSMOZ, count: 4 }] })], catalog)
    expect([...all.quests.keys()].sort()).toEqual([1, 2, 4, 5])
    const some = combine([quests({ groups: [{ category: KROSMOZ, count: 3 }] })], catalog)
    expect(some.quests.size).toBe(0)
  })

  it('una fila dudosa espera a que el jugador diga que sí', () => {
    const captures = [quests({ rows: [read(1, false)] })]
    const before = combine(captures, catalog)
    expect(before.quests.size).toBe(0)
    expect([...before.doubts.keys()]).toEqual([1])
    const after = combine(captures, catalog, new Map([[1, true]]))
    expect(after.quests.get(1)).toBe('read')
    expect(after.doubts.size).toBe(0)
  })

  it('una dudosa que se marca por otra razón no hay que revisarla, tampoco al desmarcarla', () => {
    const captures = [quests({ rows: [read(1, false)], groups: [{ category: KROSMOZ, count: 4 }] })]
    const marked = combine(captures, catalog)
    expect(marked.quests.get(1)).toBe('group')
    expect(marked.doubts.size).toBe(0)
    const unticked = combine(captures, catalog, new Map([[1, false]]))
    expect(unticked.doubts.size).toBe(0)
    expect([...unticked.unticked]).toEqual([1])
  })

  it('lo que el jugador desmarca no vuelve por otra razón, ni trae lo de antes', () => {
    const result = combine(
      [
        quests({ rows: [read(6)] }),
        { kind: 'achievements', rows: [{ id: 100, done: true }], complete: [] },
      ],
      catalog,
      new Map([[6, false]]),
    )
    expect(result.quests.size).toBe(0)
  })
})

describe('preparar la imagen', () => {
  it('amplía hasta 4000 px y nunca más de 3,5 veces', () => {
    expect(scaleFor(2000, 1000)).toBe(2)
    expect(scaleFor(800, 600)).toBe(3.5)
    expect(scaleFor(5000, 1400)).toBe(0.8)
  })

  it('una captura muy alta no pasa de lo que un móvil puede pintar', () => {
    const scale = scaleFor(1000, 8000)
    expect(1000 * scale * 8000 * scale).toBeCloseTo(16_000_000, -2)
  })

  it('deja el texto oscuro sobre blanco, también en la fila seleccionada', () => {
    // Media imagen gris oscuro y media dorada, con una raya clara en cada una.
    const w = 200
    const h = 100
    const rgba = new Uint8ClampedArray(w * h * 4)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const base = x < 100 ? 45 : 130
        rgba.fill(y >= 48 && y < 52 ? base + 70 : base, (y * w + x) * 4, (y * w + x) * 4 + 3)
      }
    const out = prepare(rgba, w, h, w * 2, h * 2)
    expect(out).toHaveLength(w * 2 * h * 2 * 4)
    const value = (x: number, y: number) => out[(y * w * 2 + x) * 4]!
    for (const x of [60, 340]) {
      expect(value(x, 100)).toBeLessThan(140)
      expect(value(x, 20)).toBeGreaterThan(230)
    }
  })
})
