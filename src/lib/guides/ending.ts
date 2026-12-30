// Lo que enseña el final de una guía (DESIGN.md, Guide ending): la misión siguiente o, si con esta se
// acaba el logro, el siguiente logro; quien la da, su paisaje y la cadena del logro. Código puro.
import type { ImageAsset } from '@/components/ui/types'
import type { QuestChain } from '@/lib/achievements/chain'
import type { GuideAchievement } from '@/lib/achievements/queries'

import type { NextQuestCardData } from './page'

export type NextStop =
  | { kind: 'quest'; card: NextQuestCardData }
  | { kind: 'achievement'; title: string; href: string; levels?: string; zone?: string }

export interface GuideEnding {
  next?: NextStop
  /** El paisaje de lo que sigue; sin él, el de esta guía. */
  scene?: ImageAsset
  /** Quien da la misión siguiente, o la primera del logro siguiente. */
  giver?: ImageAsset
  /** El logro, con las misiones que van antes y después de la de esta guía. */
  chain?: QuestChain & { name: string; href?: string; label?: string }
}

export function guideEnding({
  card,
  achievement,
  zoneBackground,
}: {
  card: NextQuestCardData | null | undefined
  /** Los logros de la misión. Una entrada de la caché de antes no trae ni la cadena ni el siguiente. */
  achievement: Partial<Pick<GuideAchievement, 'chain' | 'next'>> | null | undefined
  zoneBackground?: ImageAsset | null
}): GuideEnding {
  const following = card ? null : achievement?.next
  const next: NextStop | undefined = card
    ? { kind: 'quest', card }
    : following
      ? {
          kind: 'achievement',
          title: following.name,
          href: `/${following.slug}`,
          ...(following.levels && { levels: following.levels }),
          ...(following.zone && { zone: following.zone }),
        }
      : undefined
  const scene = card?.scene ?? following?.scene ?? zoneBackground
  const giver = card ? card.giver : following?.giver
  const chain = achievement?.chain
  return {
    ...(next && { next }),
    ...(scene && { scene }),
    ...(giver && { giver }),
    // Un logro de una sola misión no tiene cadena que enseñar.
    ...(chain &&
      chain.quests.length > 1 && {
        chain: {
          quests: chain.quests,
          current: chain.current,
          name: chain.page.name,
          ...(chain.page.published && { href: `/${chain.page.slug}` }),
        },
      }),
  }
}
