import { renderToStaticMarkup } from 'react-dom/server'

import { MetalogrosIndex } from '@/components/achievement/MetalogrosIndex'
import type { IndexAchievement, IndexZone } from '@/lib/achievements/metalogros'
import type { IndexSearchData } from '@/lib/achievements/metalogros-search'

// El marcado real del índice de metalogros, para las pruebas de lo que hacen sus islas con él.

export const achievement = (
  name: string,
  extra: Partial<IndexAchievement> = {},
): IndexAchievement => ({
  name,
  meta: '2 misiones',
  off: false,
  href: `/${name.toLowerCase().replaceAll(' ', '-')}`,
  ...extra,
})

/** Uno en preparación: sin enlace. */
export const pending = (name: string): IndexAchievement => ({ name, meta: '', off: true })

export const zone = (
  name: string,
  achievements: IndexAchievement[],
  extra: Partial<IndexZone> = {},
): IndexZone => ({
  name,
  anchor: name.toLowerCase().replaceAll(' ', '-'),
  aliases: [],
  preparing: false,
  off: false,
  count: `${achievements.length} logros`,
  counts: `${achievements.length} logros`,
  achievements,
  guides: [],
  guidesFolded: false,
  ...extra,
})

export const indexMarkup = (
  zones: IndexZone[],
  search: IndexSearchData = { z: [], a: [], q: [] },
) =>
  renderToStaticMarkup(
    <MetalogrosIndex
      view={{ sections: [{ key: 'zones', title: 'Zonas', zones }], search }}
      media=""
    />,
  )
