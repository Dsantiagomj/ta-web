import { labelIcon } from '@/components/game/game-icons'
import { IconWell } from '@/components/game/IconWell'
import { CopyName } from '@/components/game/Item'
import { Checkbox } from '@/components/ui/Checkbox'
import type { NeedGroupView, NeedOptionView, NeedRowView } from '@/lib/checklists/page'
import { checklistPageStrings as s } from '@/lib/checklists/strings'
import { formatAmount } from '@/lib/guides/display'

import { pageStrings as p } from './page-strings'

/** Las opciones de una fila, la primera y las demás: «Pandaburg o Pandapils». */
export const needOptions = (row: NeedRowView): NeedOptionView[] => [
  row,
  ...(row.alternatives ?? []),
]

/** El nombre de una fila con sus opciones: «Pandaburg o Pandapils». */
export const needName = (row: NeedRowView) =>
  needOptions(row)
    .map((option) => option.name)
    .join(` ${s.needOr} `)

/**
 * Las opciones de una fila con su cantidad: «1 × Pandaburg o 1 × Pandapils». La cantidad se ve
 * o, en una casilla de Objetos que ya la enseña en su icono, solo la oye un lector de
 * pantalla. Con varias opciones, cada objeto es su propio `copyhost`: copiar uno no tapa al
 * otro. Con una sola, el `copyhost` es la fila entera (`soleCopyhost`).
 */
export function NeedOptions({ row, amounts }: { row: NeedRowView; amounts: 'shown' | 'hidden' }) {
  const options = needOptions(row)
  return options.map((option, index) => {
    const amount =
      amounts === 'shown' ? (
        <b>{formatAmount(option.quantity)} ×</b>
      ) : (
        <span className="sr-only">{formatAmount(option.quantity)} × </span>
      )
    const name =
      option.kind === 'item' ? (
        <CopyName name={option.name} />
      ) : (
        <span className="ck-plain">{option.name}</span>
      )
    const own = options.length > 1 && option.kind === 'item'
    return (
      <span key={index} className="ck-need__o">
        {index > 0 && ` ${s.needOr} `}
        <span className={own ? 'copyhost ck-opt ck-need__q' : 'ck-need__q'}>
          {amount}
          {amounts === 'shown' && ' '}
          {name}
        </span>
      </span>
    )
  })
}

/** La fila entera copia el nombre solo si es un único objeto del juego. */
export const soleCopyhost = (row: NeedRowView) => row.kind === 'item' && !row.alternatives?.length

function NeedRow({
  row,
  category,
  stepId,
}: {
  row: NeedRowView & { prerequisite?: string; prerequisiteText?: string }
  category: NeedGroupView['category']
  stepId: string
}) {
  return (
    <li className={`row ck-need${soleCopyhost(row) ? ' copyhost' : ''}`}>
      <Checkbox
        className="ck-js"
        data-own={`${row.key}#${stepId}`}
        {...(row.prerequisite && { 'data-pre': row.prerequisite })}
        disabled
        data-ck-wait
        aria-label={p.own(needName(row))}
      />
      {row.kind === 'item' ? (
        <IconWell image={row.icon} />
      ) : (
        <IconWell file={labelIcon(row.name, category)} />
      )}
      <span className="ck-need__t">
        <NeedOptions row={row} amounts="shown" />
        {row.note && <span className="ck-item__r">{row.note}</span>}
        {row.givenIn && <span className="ck-item__r">{s.givenIn(row.givenIn)}</span>}
        {row.prerequisiteText && (
          <span className="ck-item__r">{s.prerequisiteFor(row.prerequisiteText)}</span>
        )}
      </span>
    </li>
  )
}

export function NeedGroups({
  groups,
  heading,
  stepId,
}: {
  groups: NeedGroupView<NeedRowView & { prerequisite?: string }>[]
  heading: number
  stepId: string
}) {
  const H = `h${heading}` as 'h4'
  return groups.map((group) => (
    <div key={group.title} className="ck-needs__g">
      <H className="ck-micro">{group.title}</H>
      <ul role="list" className="needs__items">
        {group.rows.map((row, index) => (
          <NeedRow key={index} row={row} category={group.category} stepId={stepId} />
        ))}
      </ul>
    </div>
  ))
}
