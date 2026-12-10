import { getDataByPath, getSiblingData, rowLabelData, unflatten } from 'payload/shared'
import { describe, expect, it } from 'vitest'

// patches/payload@3.92.1.patch: getSiblingData y getDataByPath recorrían todos los campos del
// formulario en cada llamada. El panel las llama una vez por fila de array (la etiqueta de la
// fila) y por campo al validar, así que con una checklist de 200 pasos el coste crecía con el
// cuadrado de los pasos. El parche indexa las claves una vez por estado del formulario y debe
// devolver exactamente lo mismo que el código original.

type Fields = Record<string, { value?: unknown; rows?: unknown[]; disableFormData?: boolean }>

// Una copia del código original de payload@3.92.1 (dist/utilities), para comparar. Al actualizar
// Payload, cópialo de nuevo de la versión nueva antes de rehacer el parche.

function originalGetDataByPath(fields: Fields, path: string) {
  const pathPrefixToRemove = path.substring(0, path.lastIndexOf('.') + 1)
  const name = path.split('.').pop()!
  const data: Record<string, unknown> = {}
  Object.keys(fields).forEach((key) => {
    if (!fields[key]?.disableFormData && (key.indexOf(`${path}.`) === 0 || key === path)) {
      data[key.replace(pathPrefixToRemove, '')] = fields[key]?.value
      if (fields[key]?.rows && fields[key].rows.length === 0) {
        data[key.replace(pathPrefixToRemove, '')] = []
      }
    }
  })
  return (unflatten(data) as Record<string, unknown>)?.[name]
}

function originalGetSiblingData(fields: Fields, path: string) {
  if (path.indexOf('.') === -1) return getSiblingData(fields as never, path)
  const siblingFields: Record<string, unknown> = {}
  const pathSegments = path.split('.')
  const lastSegment = pathSegments[pathSegments.length - 1]!
  const parentFieldPath = !Number.isNaN(Number(lastSegment))
    ? `${path}.`
    : path.substring(0, path.lastIndexOf('.') + 1)
  Object.keys(fields).forEach((fieldKey) => {
    if (!fields[fieldKey]?.disableFormData && fieldKey.indexOf(parentFieldPath) === 0) {
      siblingFields[fieldKey.replace(parentFieldPath, '')] = fields[fieldKey]?.value
    }
  })
  return unflatten(siblingFields)
}

/** Un formulario como el de una checklist: pasos con tramos, objetos y misiones. */
function checklistForm(stepCount: number): Fields {
  const fields: Fields = {
    name: { value: 'Rush' },
    steps: { value: stepCount, rows: Array.from({ length: stepCount }, () => ({})) },
    prerequisites: { value: 0, rows: [] },
    'group.title': { value: 'Grupo' },
    'group.inner.flag': { value: true },
  }
  for (let i = 0; i < stepCount; i++) {
    fields[`steps.${i}.id`] = { value: `fila-${i}` }
    fields[`steps.${i}.stepId`] = { value: `paso-${i}` }
    fields[`steps.${i}.segments`] = { value: 2, rows: [{}, {}], disableFormData: true }
    fields[`steps.${i}.segments.0.text`] = { value: `Texto ${i}` }
    fields[`steps.${i}.segments.0.kind`] = { value: 'plain' }
    fields[`steps.${i}.segments.1.text`] = { value: `Otro ${i}` }
    fields[`steps.${i}.segments.1.closes`] = { value: [`paso-${i + 1}`] }
    fields[`steps.${i}.items`] = { value: i % 3, rows: Array.from({ length: i % 3 }, () => ({})) }
    for (let j = 0; j < i % 3; j++) fields[`steps.${i}.items.${j}.item`] = { value: 100 + j }
    fields[`steps.${i}.hidden`] = { value: 'no se envía', disableFormData: true }
  }
  return fields
}

const paths = (stepCount: number) => [
  'name',
  'steps',
  'prerequisites',
  'group',
  'group.title',
  'group.inner',
  'group.inner.flag',
  'missing',
  'missing.0.x',
  ...Array.from({ length: stepCount }, (_, i) => [
    `steps.${i}`,
    `steps.${i}.stepId`,
    `steps.${i}.segments`,
    `steps.${i}.segments.0`,
    `steps.${i}.segments.0.text`,
    `steps.${i}.segments.1.closes`,
    `steps.${i}.items`,
    `steps.${i}.items.0`,
    `steps.${i}.items.0.item`,
    `steps.${i}.hidden`,
  ]).flat(),
]

describe('getSiblingData y getDataByPath parcheados', () => {
  // 14 pasos: «steps.1» es prefijo de texto de «steps.10» sin ser su padre.
  const fields = checklistForm(14)

  it('getDataByPath devuelve lo mismo que el original para cualquier ruta', () => {
    for (const path of paths(14)) {
      expect(getDataByPath(fields as never, path), path).toEqual(
        originalGetDataByPath(fields, path),
      )
    }
  })

  it('getSiblingData devuelve lo mismo que el original para cualquier ruta', () => {
    for (const path of paths(14)) {
      expect(getSiblingData(fields as never, path), path).toEqual(
        originalGetSiblingData(fields, path),
      )
    }
  })

  it('un estado nuevo del formulario se lee de nuevo', () => {
    const before = checklistForm(3)
    const after: Fields = { ...before, 'steps.1.stepId': { value: 'cambiado' } }
    delete after['steps.2.id']
    after['steps.2.extra'] = { value: 'nuevo' }
    expect(getDataByPath(before as never, 'steps.2')).toEqual(
      originalGetDataByPath(before, 'steps.2'),
    )
    expect(getDataByPath(after as never, 'steps.2')).toEqual(
      originalGetDataByPath(after, 'steps.2'),
    )
    expect(getSiblingData(after as never, 'steps.1.stepId')).toEqual(
      originalGetSiblingData(after, 'steps.1.stepId'),
    )
  })

  it('las etiquetas de 200 filas recorren el formulario una sola vez', () => {
    let reads = 0
    const form = new Proxy(checklistForm(200), {
      ownKeys(target) {
        reads++
        return Reflect.ownKeys(target)
      },
    })
    for (let i = 0; i < 200; i++) {
      getSiblingData(form as never, `steps.${i}`)
      getDataByPath(form as never, `steps.${i}`)
    }
    expect(reads).toBe(1)
  })
})

// rowLabelData es lo que lee la etiqueta de cada fila (RowLabelProvider en el parche de
// @payloadcms/ui): getDataByPath(path) || getSiblingData(path), como el original, pero devuelve el
// mismo objeto mientras no cambie ningún campo de la fila, para que la etiqueta no se vuelva a pintar
// con cada tecla en otra fila.
describe('rowLabelData', () => {
  const original = (fields: Fields, path: string) =>
    originalGetDataByPath(fields, path) || originalGetSiblingData(fields, path)
  const memo = () => ({ current: null })

  it('devuelve lo mismo que getDataByPath || getSiblingData del original', () => {
    const fields = checklistForm(14)
    for (const path of paths(14)) {
      expect(rowLabelData(fields as never, path, memo()), path).toEqual(original(fields, path))
    }
  })

  it('con un cambio fuera de la fila devuelve el mismo objeto', () => {
    const before = checklistForm(14)
    const row = memo()
    const first = rowLabelData(before as never, 'steps.1', row)
    const after = {
      ...before,
      'steps.10.stepId': { value: 'otro' },
      'steps.0.items': { value: 0, rows: [] },
    }
    expect(rowLabelData(after as never, 'steps.1', row)).toBe(first)
  })

  it('con un cambio o una clave nueva dentro de la fila devuelve el dato nuevo', () => {
    const before = checklistForm(14)
    const row = memo()
    rowLabelData(before as never, 'steps.1', row)
    const changed = { ...before, 'steps.1.segments.0.text': { value: 'Nuevo' } }
    expect(rowLabelData(changed as never, 'steps.1', row)).toEqual(original(changed, 'steps.1'))
    const added: Fields = { ...changed, 'steps.1.extra': { value: 'más' } }
    expect(rowLabelData(added as never, 'steps.1', row)).toEqual(original(added, 'steps.1'))
    const removed: Fields = { ...added }
    delete removed['steps.1.extra']
    expect(rowLabelData(removed as never, 'steps.1', row)).toEqual(original(removed, 'steps.1'))
  })

  it('un campo sin fila (colapsable) sigue a sus hermanos', () => {
    const before = checklistForm(3)
    const row = memo()
    expect(rowLabelData(before as never, 'group.inner', row)).toEqual(
      original(before, 'group.inner'),
    )
    const after = { ...before, 'group.title': { value: 'Otro grupo' } }
    expect(rowLabelData(after as never, 'group.inner', row)).toEqual(original(after, 'group.inner'))
  })
})
