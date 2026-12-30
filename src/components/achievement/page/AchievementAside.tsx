import { GuideRichText } from '@/components/game/GuideRichText'
import { IconWell } from '@/components/game/IconWell'
import { hasRewards, RewardRows, type QuestFactsData } from '@/components/game/QuestFacts'
import type { AchievementObjectives, CountsFor } from '@/lib/achievements/page'
import { achievementPageStrings as s } from '@/lib/achievements/strings'
import type { RichTextState } from '@/lib/guides/page'

/** Si un texto de Torre lleva un vídeo (src/blocks/ProseVideoBlock.ts). */
const hasVideo = (content: RichTextState): boolean =>
  (content.root.children as { type?: string; fields?: { blockType?: string } }[]).some(
    (node) => node.type === 'block' && node.fields?.blockType === 'proseVideo',
  )

/**
 * Lo que escribió Torre: el vídeo, si lo hay, y sus avisos. Va arriba, al lado de las misiones: es
 * lo primero que se busca.
 */
export function AchievementNotes({ texts }: { texts: (RichTextState | null | undefined)[] }) {
  const own = texts.filter((text): text is RichTextState => Boolean(text))
  if (own.length === 0) return null
  const video = own.some(hasVideo)
  return (
    <section className="lo__sec lo__sec--notes" aria-labelledby="torre">
      <h2 id="torre">{video ? s.videoHeading : s.notesHeading}</h2>
      {own
        .sort((a, b) => Number(hasVideo(b)) - Number(hasVideo(a)))
        .map((text, index) => (
          <div key={index} className="guide-body">
            <GuideRichText content={text} />
          </div>
        ))}
    </section>
  )
}

/** Las recompensas, con todos sus objetos a la vista. No se copian (DESIGN.md, Copy). */
export function AchievementRewards({
  rewards,
  idPrefix = '',
}: {
  rewards: QuestFactsData['rewards']
  /** Solo en /sistema, que las repite por tema: que los ids no se repitan. */
  idPrefix?: string
}) {
  if (!hasRewards(rewards)) return null
  return (
    <section className="lo__sec lo__sec--rewards" aria-labelledby={`${idPrefix}recompensas`}>
      <h2 id={`${idPrefix}recompensas`}>{s.rewards}</h2>
      <ul role="list">
        <RewardRows rewards={rewards} />
      </ul>
    </section>
  )
}

/** «Cuenta para»: los logros del juego que piden este, directamente o a través de otro. */
export function AchievementCounts({ countsFor }: { countsFor: CountsFor[] }) {
  if (countsFor.length === 0) return null
  return (
    <section className="lo__sec lo__sec--counts" aria-labelledby="cuenta">
      <h2 id="cuenta">{s.countsFor}</h2>
      <ul role="list">
        {countsFor.map((meta) => (
          <li key={meta.name} className="row">
            {meta.icon ? <IconWell image={meta.icon} /> : <IconWell icon="achievement" />}
            <span>
              <b>{meta.name}</b>
              <small>
                {s.countsForLine(meta.achievements)}
                {meta.points != null && ` ${s.points(meta.points)}.`}
              </small>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * Lo que pide un logro sin misiones (los de Alineamiento), en su lugar: la descripción del juego y
 * sus objetivos. Sin números ni enlaces: se cumplen a la vez, no son pasos.
 */
export function AchievementGoals({ objectives }: { objectives: AchievementObjectives }) {
  return (
    <section className="lo__sec lo__sec--quests" aria-labelledby="objetivos">
      <h2 id="objetivos">{s.objectivesHeading}</h2>
      {objectives.description && <p>{objectives.description}</p>}
      <ul className="lo__goals" role="list">
        {objectives.items.map((item, index) => (
          <li key={`${index}-${item}`}>{item}</li>
        ))}
      </ul>
    </section>
  )
}
