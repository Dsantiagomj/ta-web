import { describe, expect, it } from 'vitest'

import { cardNpcStyle } from '@/components/checklist-admin/card-preview'
import {
  segmentKindHelp,
  stepPreview,
  stepPreviewSignature,
} from '@/components/checklist-admin/step-preview'
import { checklistStrings } from '@/lib/checklists/strings'

// Lo que leen la vista previa del paso y la de la tarjeta, sin React (odd/tasks/
// panel-escritura.md, S4): cada paso del formulario de Payload es un campo por ruta.

const f = (entries: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(entries).map(([path, value]) => [path, { value }]))

describe('segmentKindHelp', () => {
  it('cada tipo dice qué hace', () => {
    expect(segmentKindHelp('stop')).toEqual({
      help: 'Avanza una misión hasta un objetivo y para. Otro paso la termina después.',
      was: 'Detente aquí',
    })
  })

  it('«Antes» solo sale si el nombre cambió', () => {
    expect(segmentKindHelp('plain')?.was).toBe('Normal')
    expect(segmentKindHelp('resolve')?.was).toBe('Aquí se resuelve')
    expect(segmentKindHelp('note')?.was).toBeUndefined()
    expect(segmentKindHelp('tip')?.was).toBeUndefined()
  })

  it('un valor desconocido no dice nada, sin romper', () => {
    expect(segmentKindHelp('otro')).toBeNull()
    expect(segmentKindHelp(undefined)).toBeNull()
  })

  it('el nombre viejo es distinto del nuevo en los tres renombrados', () => {
    for (const kind of ['plain', 'stop', 'resolve'] as const) {
      expect(checklistStrings.segmentKindGuide[kind].was).not.toBe(
        checklistStrings.segmentKinds[kind],
      )
    }
  })
})

describe('stepPreview', () => {
  const fields = f({
    steps: 3,
    'steps.0.stepId': 'a',
    'steps.1.stepId': 'b',
    'steps.1.zone': 'Anutropía',
    'steps.1.segments': 3,
    'steps.1.segments.0.kind': 'plain',
    'steps.1.segments.0.text': 'Habla con el Abuelo.',
    'steps.1.segments.1.kind': 'stop',
    'steps.1.segments.1.text': 'Para aquí.',
    'steps.1.segments.1.quest': 42,
    'steps.1.segments.2.kind': 'tip',
    'steps.1.segments.2.text': 'Compra antes.',
    'steps.1.quests': 2,
    'steps.1.quests.0.quest': { relationTo: 'quests', value: 42 },
    'steps.1.quests.0.kind': 'mandatory',
    'steps.1.quests.1.quest': 43,
    'steps.1.quests.1.kind': 'take',
    'steps.2.stepId': 'c',
    'steps.2.closes': ['b'],
  })

  it('lee el número, la zona, los tramos en su orden y las misiones del paso', () => {
    expect(stepPreview(fields, 1)).toEqual({
      number: 2,
      title: 'Habla con el Abuelo',
      zone: 'Anutropía',
      pieces: [
        { kind: 'plain', text: 'Habla con el Abuelo.', quest: null, closesAt: null },
        { kind: 'stop', text: 'Para aquí.', quest: 42, closesAt: 3 },
        { kind: 'tip', text: 'Compra antes.', quest: null, closesAt: null },
      ],
      quests: [
        { quest: 42, kind: 'mandatory' },
        { quest: 43, kind: 'take' },
      ],
    })
  })

  it('el título es el que escribió Torre o, vacío, el que saldrá del texto', () => {
    const own = { ...fields, ...f({ 'steps.1.title': 'La casa del Abuelo' }) }
    expect(stepPreview(own, 1)?.title).toBe('La casa del Abuelo')
    expect(stepPreview({ ...fields, ...f({ 'steps.1.title': ' ' }) }, 1)?.title).toBe(
      'Habla con el Abuelo',
    )
    expect(stepPreview(fields, 0)?.title).toBeNull()
  })

  it('«se cierra en el N»: el primer paso que lo termina, también con un tramo de terminar', () => {
    const viaSegment = f({
      steps: 3,
      'steps.0.stepId': 'a',
      'steps.0.segments': 1,
      'steps.0.segments.0.kind': 'stop',
      'steps.0.segments.0.text': 'x',
      'steps.1.stepId': 'b',
      'steps.2.stepId': 'c',
      'steps.2.segments': 1,
      'steps.2.segments.0.kind': 'resolve',
      'steps.2.segments.0.text': 'y',
      'steps.2.segments.0.closes': ['a'],
    })
    expect(stepPreview(viaSegment, 0)?.pieces[0]?.closesAt).toBe(3)
  })

  it('un paso que no se cierra en ninguno no dice nada', () => {
    expect(stepPreview(fields, 2)?.pieces).toEqual([])
    expect(stepPreview(fields, 5)).toBeNull()
  })

  it('un tramo sin tipo se lee como texto, y uno sin texto sale vacío', () => {
    const odd = f({ steps: 1, 'steps.0.segments': 1 })
    expect(stepPreview(odd, 0)?.pieces).toEqual([])
    const noKind = f({ steps: 1, 'steps.0.segments': 1, 'steps.0.segments.0.text': 'Hola' })
    expect(stepPreview(noKind, 0)?.pieces[0]).toMatchObject({ kind: 'plain', text: 'Hola' })
  })

  it('la firma solo cambia si cambia lo que se pinta', () => {
    const base = stepPreviewSignature(fields, 1)
    expect(stepPreviewSignature({ ...fields, 'steps.0.zone': { value: 'otra' } }, 1)).toBe(base)
    expect(
      stepPreviewSignature({ ...fields, 'steps.1.segments.0.text': { value: 'otro' } }, 1),
    ).not.toBe(base)
  })
})

describe('cardNpcStyle', () => {
  it('vacío, lo de siempre: 52, -14 y 9', () => {
    expect(cardNpcStyle({})).toEqual({ '--npc-h': '52%', '--npc-r': '-14%', '--npc-t': '9%' })
  })

  it('con números, los mismos que usa la tarjeta del índice (--npc-h, --npc-r, --npc-t)', () => {
    expect(cardNpcStyle({ npcHeight: 70, npcRight: 0, npcTop: -5 })).toEqual({
      '--npc-h': '70%',
      '--npc-r': '0%',
      '--npc-t': '-5%',
    })
  })

  it('un valor que no es número cae al de siempre', () => {
    expect(cardNpcStyle({ npcHeight: '', npcRight: null, npcTop: undefined })).toEqual({
      '--npc-h': '52%',
      '--npc-r': '-14%',
      '--npc-t': '9%',
    })
  })
})
