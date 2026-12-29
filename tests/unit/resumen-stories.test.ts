import { describe, expect, it } from 'vitest'

import { storiesOf } from '@/components/members/resumen/stories'
import type { ChecklistEntry } from '@/lib/checklists/list'

// Las checklists del Resumen de /cuenta: su sitio, quien sale en ellas y en qué orden se proponen.
const entry = (slug: string, extra: Partial<ChecklistEntry> = {}): ChecklistEntry => ({
  slug,
  name: slug,
  state: 'published',
  href: `/${slug}`,
  ...extra,
})

describe('storiesOf', () => {
  it('van en el orden de la portada, y detrás las que no salen en ella', () => {
    const found = storiesOf([
      entry('una-nueva'),
      entry('checklist-nebuloso'),
      entry('checklist-progresion'),
    ])
    expect(found.map(({ slug }) => slug)).toEqual([
      'checklist-progresion',
      'checklist-nebuloso',
      'una-nueva',
    ])
  })

  it('solo las publicadas: una en preparación no tiene página del sitio', () => {
    expect(
      storiesOf([entry('checklist-silvestre', { state: 'preparing', href: '/antigua' })]),
    ).toEqual([])
  })

  it('las de la portada llevan su paisaje y su personaje; las demás, lo que subió Torre', () => {
    const image = { src: '/media/x.webp', width: 10, height: 20, srcSet: [] }
    const [cast, other, bare] = storiesOf([
      entry('checklist-progresion', { scene: image }),
      entry('una-nueva', { scene: image, npc: image }),
      entry('otra'),
    ])
    expect(cast!.place!.src).toBe('/img/inicio/paisaje-submar-1600.avif')
    expect(cast!.who!.src).toBe('/img/inicio/pnj-ganymed.avif')
    const file = { src: '/media/x.webp', width: 10, height: 20 }
    expect(other).toMatchObject({ place: file, who: file })
    expect(bare).toEqual({ slug: 'otra', name: 'otra', href: '/otra' })
  })
})
