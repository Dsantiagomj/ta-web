'use client'

import Link from 'next/link'

import { CloseIcon, PlusIcon } from '@/components/admin/quest-picker/icons'
import {
  questLevelText,
  toQuestOption,
  type QuestDocLite,
} from '@/components/admin/quest-picker/quest-search'
import { achievementStrings } from '@/lib/achievements/strings'

import type { GuideInfo } from './route-data'

const t = achievementStrings.editor

const NO_EXCLUDED: ReadonlySet<number> = new Set()

/** El nombre que Torre ve de una misión: el corregido, el de DofusDB o su número mientras carga. */
export function questName(id: number, doc: QuestDocLite | null | undefined): string {
  return doc ? toQuestOption(doc, NO_EXCLUDED).name : `#${id}`
}

interface QuestCardProps {
  id: number
  /** undefined: todavía carga; null: la API no la devolvió. */
  doc: QuestDocLite | null | undefined
  guide: GuideInfo | undefined
  /** Si ya se sabe qué guías hay: antes no se enseña ninguna etiqueta. */
  guidesReady: boolean
  adminUrl: string
  onRemove?: () => void
}

/** Una misión del logro: su nombre, nivel y zona, y si tiene guía (con su enlace). */
export function QuestCard({ id, doc, guide, guidesReady, adminUrl, onRemove }: QuestCardProps) {
  const name = questName(id, doc)
  const meta = doc
    ? [questLevelText(doc), doc.zone?.trim()].filter(Boolean).join(' · ')
    : doc === null
      ? t.questMissing
      : t.questLoading
  return (
    <div className="ta-q">
      <div className="ta-q__text">
        <strong title={name}>{name}</strong>
        <small>{meta}</small>
      </div>
      {guidesReady ? <GuidePill adminUrl={adminUrl} guide={guide} id={id} name={name} /> : null}
      {onRemove ? (
        <button
          aria-label={t.removeQuest(name)}
          className="ta-icon-btn ta-q__remove"
          onClick={onRemove}
          type="button"
        >
          <CloseIcon />
        </button>
      ) : null}
    </div>
  )
}

function GuidePill({
  adminUrl,
  guide,
  id,
  name,
}: {
  adminUrl: string
  guide: GuideInfo | undefined
  id: number
  name: string
}) {
  if (!guide) {
    return (
      <Link
        aria-label={t.guide.createFor(name)}
        className="ta-pill ta-pill--new"
        href={`${adminUrl}/collections/quest-guides/create?quest=${id}`}
      >
        <PlusIcon size={12} />
        {t.guide.create}
      </Link>
    )
  }
  const published = guide.state === 'published'
  return (
    <Link
      aria-label={published ? t.guide.openPublished(name) : t.guide.openDraft(name)}
      className={`ta-pill ${published ? 'ta-pill--ok' : 'ta-pill--draft'}`}
      href={`${adminUrl}/collections/quest-guides/${guide.guideId}`}
    >
      {published ? t.guide.published : t.guide.draft}
    </Link>
  )
}
