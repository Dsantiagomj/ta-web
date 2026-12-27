'use client'

import { useFormFields } from '@payloadcms/ui'
import { useEffect, useMemo, useState } from 'react'

import { ownStepIndex } from '@/lib/admin/checklist-pickers'
import { fetchRelationTitle } from '@/lib/admin/row-labels'
import { checklistStrings } from '@/lib/checklists/strings'

import { useApiUrl } from '../quest-guide-admin/linked-quest'
import { type PreviewPiece, type StepPreviewModel, stepPreviewSignature } from './step-preview'

const t = checklistStrings.panel.stepPreview
const questKinds = checklistStrings.questKinds as Record<string, string>

/**
 * Los nombres de las misiones, por id. Se piden una vez por misión (con lote y recuerdo, como
 * los nombres de las filas), no con cada tecla: sin nombre todavía, sale «Misión #id».
 */
function useQuestNames(ids: number[]): (id: number) => string {
  const apiUrl = useApiUrl()
  const [names, setNames] = useState<Record<number, string>>({})
  const key = ids.join(',')

  // Sincroniza con la API REST de Payload, fuera de React: el nombre de cada misión del paso.
  useEffect(() => {
    let active = true
    for (const id of key ? key.split(',').map(Number) : []) {
      void fetchRelationTitle(apiUrl, 'quests', id).then((title) => {
        if (active && title) setNames((known) => ({ ...known, [id]: title }))
      })
    }
    return () => {
      active = false
    }
  }, [apiUrl, key])

  return (id) => names[id] ?? t.quest(id)
}

function Piece({ piece, name }: { piece: PreviewPiece; name: (id: number) => string }) {
  const text = piece.text
  switch (piece.kind) {
    case 'stop':
      return (
        <>
          {text ? <p>{text}</p> : null}
          {piece.quest !== null || piece.closesAt !== null ? (
            <div className="ta-sp__mq">
              <span>{piece.quest !== null ? name(piece.quest) : null}</span>
              {piece.closesAt !== null ? (
                <span className="ta-sp__stop">{t.closesAt(piece.closesAt)}</span>
              ) : null}
            </div>
          ) : null}
        </>
      )
    case 'resolve':
      return text ? <div className="ta-sp__resolve">{text}</div> : null
    case 'note':
      return text ? <div className="ta-sp__note">{text}</div> : null
    case 'tip':
      return text ? (
        <div className="ta-sp__tip">
          <b>{t.tip}</b> {text}
        </div>
      ) : null
    case 'must':
      return text ? (
        <div className="ta-sp__must">
          <b>{t.must}</b> {text}
        </div>
      ) : null
    case 'includes':
      return text ? (
        <div className="ta-sp__note">
          <b>{t.includes}</b> {text}
        </div>
      ) : null
    default:
      return text ? <p>{text}</p> : null
  }
}

/**
 * «Así se verá» del paso abierto: su título, sus tramos por tipo, la línea «se cierra en el N» y sus
 * misiones, como en la web (odd/tasks/panel-escritura.md, S4). Lee solo el formulario: el
 * componente se suscribe a lo que pinta (stepPreviewSignature), no a cada tecla de otros campos.
 * Es un campo `ui` dentro del paso: no guarda nada.
 */
export function StepPreview({ path }: { path: string }) {
  const index = ownStepIndex(path)
  const signature = useFormFields(([fields]) =>
    index === null ? 'null' : stepPreviewSignature(fields, index),
  )
  const model = useMemo(() => JSON.parse(signature) as StepPreviewModel | null, [signature])
  const ids = useMemo(
    () => [
      ...new Set(
        [
          ...(model?.pieces ?? []).map((piece) => piece.quest),
          ...(model?.quests ?? []).map((q) => q.quest),
        ].filter((id): id is number => id !== null),
      ),
    ],
    [model],
  )
  const name = useQuestNames(ids)
  if (!model) return null
  const under = [model.title ? t.step(model.number) : null, model.zone].filter(Boolean).join(' · ')
  const written = model.pieces.some((piece) => piece.text)

  return (
    <aside className="ta-sp" aria-label={t.label}>
      <p className="ta-sp__label">{t.label}</p>
      <div className="ta-sp__top">
        <span className="ta-sp__ban">{model.number}</span>
        <span>
          <strong>{model.title ?? t.step(model.number)}</strong>
          {under ? <small>{under}</small> : null}
        </span>
      </div>
      {written ? (
        <>
          <p className="ta-sp__k">{t.text}</p>
          {model.pieces.map((piece, at) => (
            <Piece key={at} piece={piece} name={name} />
          ))}
        </>
      ) : (
        <p className="ta-sp__empty">{t.empty}</p>
      )}
      {model.quests.length ? (
        <>
          <p className="ta-sp__k">{t.quests}</p>
          {model.quests.map((quest, at) => (
            <div className="ta-sp__mq" key={at}>
              <span>{quest.quest !== null ? name(quest.quest) : null}</span>
              <small>{questKinds[quest.kind] ?? quest.kind}</small>
            </div>
          ))}
        </>
      ) : null}
    </aside>
  )
}
