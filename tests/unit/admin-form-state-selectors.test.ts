import { describe, expect, it } from 'vitest'

import { stepsSignature } from '@/lib/admin/checklist-pickers'
import { outlineSignature } from '@/lib/admin/step-outline'
import { stepPreviewSignature } from '@/components/checklist-admin/step-preview'

// Los selectores del panel de una checklist corren en cada componente montado y con cada cambio
// del formulario. Con 200 pasos el formulario tiene ~18 mil campos: cada selector lo recorre una
// vez por estado del formulario, no una vez por componente.

type Fields = Record<string, { value?: unknown } | undefined>

const form = (stepCount: number, zone = 'Astrub'): Fields => {
  const fields: Fields = { steps: { value: stepCount }, name: { value: 'Rush' } }
  for (let i = 0; i < stepCount; i++) {
    fields[`steps.${i}.id`] = { value: `fila-${i}` }
    fields[`steps.${i}.stepId`] = { value: `paso-${i}` }
    fields[`steps.${i}.zone`] = { value: zone }
    fields[`steps.${i}.segments.0.text`] = { value: `Texto del paso ${i + 1}` }
  }
  return fields
}

/** El formulario, contando cuántas veces se recorren sus campos. */
function counted(fields: Fields) {
  const reads = { count: 0 }
  const proxy = new Proxy(fields, {
    ownKeys(target) {
      reads.count++
      return Reflect.ownKeys(target)
    },
  })
  return { fields: proxy, reads }
}

describe('selectores del panel, una vez por estado del formulario', () => {
  it('stepsSignature recorre el formulario una sola vez aunque lo pidan 50 campos', () => {
    const { fields, reads } = counted(form(20))
    const first = stepsSignature(fields)
    for (let i = 0; i < 49; i++) expect(stepsSignature(fields)).toBe(first)
    expect(reads.count).toBe(1)
  })

  it('outlineSignature recorre el formulario una sola vez aunque lo pidan 50 veces', () => {
    const { fields, reads } = counted(form(20))
    const first = outlineSignature(fields)
    for (let i = 0; i < 49; i++) expect(outlineSignature(fields)).toBe(first)
    expect(reads.count).toBe(1)
  })

  it('stepPreviewSignature recorre el formulario una sola vez para todas las vistas previas', () => {
    const { fields, reads } = counted(form(20))
    for (let i = 0; i < 20; i++) stepPreviewSignature(fields, i)
    expect(reads.count).toBe(1)
  })

  it('un estado nuevo del formulario da el resultado nuevo', () => {
    const before = form(3)
    const after = { ...before, 'steps.1.zone': { value: 'Bonta' } }
    expect(outlineSignature(before)).not.toContain('Bonta')
    expect(stepPreviewSignature(before, 1)).not.toContain('Bonta')
    expect(stepPreviewSignature(after, 1)).toContain('Bonta')
    const renamed = { ...after, 'steps.1.segments.0.text': { value: 'Otro texto' } }
    expect(stepsSignature(renamed)).toContain('Otro texto')
    expect(outlineSignature(renamed)).toContain('Otro texto')
    expect(stepsSignature(after)).not.toContain('Otro texto')
  })
})
