import { Fragment } from 'react'

import { GuideRichText } from '@/components/game/GuideRichText'
import { GAME_ICONS } from '@/components/game/game-icons'
import { ChevronIcon } from '@/components/game/icons'
import { CopyName } from '@/components/game/Item'
import { Picture } from '@/components/ui/Picture'
import type { DofusGuideView, NeedRowView, PrerequisiteLine } from '@/lib/dofus-guides/page'
import { dofusPageStrings as s } from '@/lib/dofus-guides/strings'
import { formatAmount } from '@/lib/guides/display'

import { GoIcon, QuestFigure } from './DofusQuests'

type NeedItemRow = Extract<NeedRowView, { kind: 'item' }>
type NeedNoteRow = Extract<NeedRowView, { kind: 'note' }>
type NeedGroupView = NonNullable<DofusGuideView['needs']>['groups'][number]

/** Con más filas, la lista se corta y «Ver todo lo que necesitas» la abre (dofus-guide.pcss). */
const LONG_NEEDS = 14

/** Un objeto: la fila entera copia su nombre para buscarlo en el juego. */
function NeedItem({ row }: { row: NeedItemRow }) {
  return (
    <li className="dneeds__row copyhost">
      <span className="dneeds__i" aria-hidden="true">
        {row.item.icon && <Picture image={row.item.icon} alt="" />}
      </span>
      <span className="dneeds__t">
        {row.or && `${s.or} `}
        <b>{formatAmount(row.quantity)} ×</b> <CopyName name={row.item.name} />
        {row.note && <span className="dneeds__more"> {row.note}</span>}
      </span>
    </li>
  )
}

/** El dibujo de una nota: el jefe de la mazmorra que nombra, la mazmorra o el combate. */
function NoteIcon({ row }: { row: NeedNoteRow }) {
  if (!row.boss && !row.dungeon && !row.combat) return null
  const { src, size } = GAME_ICONS[row.dungeon ? 'dungeon' : 'combat']
  return (
    <span className="dneeds__i" aria-hidden="true">
      {row.boss ? (
        <Picture image={row.boss} alt="" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- icono ya convertido
        <img src={src} width={size} height={size} alt="" loading="lazy" />
      )}
    </span>
  )
}

/** Una nota de Torre tal cual, con su cantidad delante en negrita («3 ×»). */
function NeedNote({ row }: { row: NeedNoteRow }) {
  return (
    <li className="dneeds__row">
      <NoteIcon row={row} />
      <div className="dneeds__t dneeds__note">
        {row.quantity != null && (
          <>
            <b>{formatAmount(row.quantity)} ×</b>{' '}
          </>
        )}
        <GuideRichText content={row.text} />
      </div>
    </li>
  )
}

/**
 * Un grupo de Necesitarás: su nombre y, por partes, el subtítulo de Torre sobre sus filas; en
 * cada parte, los objetos primero y después las notas, cada uno en el orden de Torre. El
 * catálogo /sistema lo pinta solo, para la miniatura del panel.
 */
export function DofusNeedGroup({ id, group }: { id: string; group: NeedGroupView }) {
  return (
    <div className="dneeds__g">
      {group.name && <h4 id={id}>{group.name}</h4>}
      {group.parts.map((part, index) => (
        <Fragment key={index}>
          {part.subtitle && <p className="dneeds__sub">{part.subtitle}</p>}
          {part.rows.length > 0 && (
            <ul role="list" aria-labelledby={group.name ? id : undefined}>
              {part.rows.map((row, at) => row.kind === 'item' && <NeedItem key={at} row={row} />)}
              {part.rows.map((row, at) => row.kind === 'note' && <NeedNote key={at} row={row} />)}
            </ul>
          )}
        </Fragment>
      ))}
    </div>
  )
}

/** Un prerrequisito: una misión o un logro que se abre entero, o la frase de Torre. */
function Prerequisite({ line }: { line: PrerequisiteLine }) {
  if (line.kind === 'text') {
    return (
      <li className="dprep__text">
        <GuideRichText content={line.text} />
      </li>
    )
  }
  const quest = line.kind === 'quest'
  return (
    <li className="dprep__quest">
      <QuestFigure
        giver={quest ? line.giver : undefined}
        icon={quest ? undefined : 'achievement'}
      />
      <span className="dprep__t">
        <span>
          <a href={line.href}>{line.label}</a>
          <GoIcon />
        </span>
        <small>{quest ? (line.meta ?? s.quest) : s.achievement}</small>
      </span>
    </li>
  )
}

const rowCount = (needs: NonNullable<DofusGuideView['needs']>) =>
  needs.groups.flatMap((group) => group.parts).reduce((sum, part) => sum + part.rows.length, 0)

/**
 * «Antes de salir» (DESIGN.md, Dofus guide page): los prerrequisitos y lo que hace falta. La
 * lista entera está aquí una sola vez: el panel de la barra la copia al abrirse (path-island.ts).
 */
export function DofusBefore({
  prerequisites,
  needs,
}: Pick<DofusGuideView, 'prerequisites' | 'needs'>) {
  if (prerequisites.length === 0 && !needs) return null
  const long = needs ? rowCount(needs) > LONG_NEEDS : false
  return (
    <div className="dprep">
      <h2 className="dprep__h">{s.before}</h2>
      {prerequisites.length > 0 && (
        <section aria-labelledby="dg-prerrequisitos">
          <h3 className="dprep__k" id="dg-prerrequisitos">
            {s.prerequisites}
          </h3>
          <ul role="list" className="dprep__list">
            {prerequisites.map((line, index) => (
              <Prerequisite key={index} line={line} />
            ))}
          </ul>
        </section>
      )}
      {needs && (
        <section
          className="dprep__needs"
          aria-labelledby="dg-necesitaras"
          data-long={long ? '' : undefined}
        >
          <h3 className="dprep__k dprep__k--needs" id="dg-necesitaras">
            {needs.title}
          </h3>
          <div className="dneeds" id="dg-necesitas">
            {needs.note && <p className="dneeds__intro">{needs.note}</p>}
            {needs.groups.map((group, index) => (
              <DofusNeedGroup key={index} id={`dg-necesitas-${index}`} group={group} />
            ))}
          </div>
          {long && (
            <button
              type="button"
              className="dprep__more"
              aria-expanded="false"
              aria-controls="dg-necesitas"
              data-less={s.needsLess}
            >
              <span>{s.needsAll}</span>
              <ChevronIcon />
            </button>
          )}
        </section>
      )}
    </div>
  )
}
