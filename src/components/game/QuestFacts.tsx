import { useId } from 'react'

import { ChevronIcon } from '@/components/ui/ChevronIcon'
import { formatAmount } from '@/lib/guides/display'
import type { QuestHeaderData } from '@/lib/guides/page'
import type { TitleSegment } from '@/lib/site/title-links'

import './game.css'
import { IconWell } from './IconWell'
import { CopyName } from './Item'
import { gameStrings } from './strings'
import type { RewardItem } from './types'

const s = gameStrings.header

/** Las tres columnas: lo mismo en la cabecera de la guía y en la del logro. */
export type QuestFactsData = Pick<QuestHeaderData, 'prerequisites' | 'needs' | 'rewards'>

/**
 * Un objeto de Recompensas: su hueco y «**4 ×** Pico de tofu», con el nombre enlazado a la
 * página que se llama igual cuando la hay. Sin cantidad cuando la nota no la decía. Nunca lleva
 * el control de copiar (DESIGN.md, Copy).
 */
export function RewardItemRow({
  reward: { item, quantity, detail, href },
}: {
  reward: RewardItem
}) {
  return (
    <li className="row">
      <IconWell image={item.icon} />
      <span>
        {quantity != null && (
          <>
            <b>{s.quantity(quantity)}</b>{' '}
          </>
        )}
        {href ? <a href={href}>{item.name}</a> : item.name}
        {detail && (
          <>
            {' '}
            <span className="rew__detail">({detail})</span>
          </>
        )}
      </span>
    </li>
  )
}

/**
 * Los objetos de la recompensa en la bolsa del inventario (DESIGN.md, Quest header): un
 * botón de divulgación con la bolsa del juego y «4 objetos» que abre su lista. Sin
 * JavaScript la lista se ve debajo; con él (data-js en <html>), empieza cerrada y la isla
 * de la página la abre y la cierra.
 */
function RewardBag({ id, items }: { id: string; items: QuestHeaderData['rewards']['items'] }) {
  return (
    <li className="bag" data-bag="">
      <button type="button" className="bag__btn" aria-expanded="false" aria-controls={id}>
        <IconWell icon="bag" />
        <span>
          <Amount value={items.length} /> {s.bagCount(items.length)}
        </span>
        <ChevronIcon className="bag__chev" />
      </button>
      <ul role="list" id={id} className="bag__list" aria-label={s.bagList}>
        {items.map((reward) => (
          <RewardItemRow key={reward.item.name} reward={reward} />
        ))}
      </ul>
    </li>
  )
}

/**
 * El hueco de una nota de Necesitarás: el jefe de la mazmorra que nombra o, si no nombra una
 * sola, el icono de mazmorra; el icono de combate en un combate; nada en las demás.
 */
function NoteSlot({ note }: { note: QuestFactsData['needs']['notes'][number] }) {
  if (note.dungeon) {
    return note.boss ? <IconWell image={note.boss} kind="dungeon" /> : <IconWell icon="dungeon" />
  }
  return note.combat ? <IconWell icon="combat" /> : null
}

/** Una cifra en negrita, con los miles separados por un espacio que no se parte. */
function Amount({ value }: { value: number }) {
  return <b>{formatAmount(value)}</b>
}

/**
 * El texto de una fila: entero como enlace si la fila es el título de una página publicada
 * (href), con enlace solo en cada título que nombra la frase (segments), o sin enlaces.
 */
export function LinkedText({
  label,
  href,
  segments,
}: {
  label: string
  href?: string
  segments?: TitleSegment[]
}) {
  if (href) return <a href={href}>{label}</a>
  if (!segments) return label
  return segments.map((segment, index) =>
    segment.href ? (
      <a key={index} href={segment.href}>
        {segment.text}
      </a>
    ) : (
      segment.text
    ),
  )
}

/** Las filas de Prerrequisitos: el libro de misión y el enlace a su guía, si está publicada. */
export function PrerequisiteRows({ lines }: { lines: QuestFactsData['prerequisites'] }) {
  return lines.map((line) => (
    <li key={line.label} className="row" data-q={line.questId}>
      {line.quest && <IconWell icon="quest" />}
      {line.href ? (
        <a href={line.href}>{line.label}</a>
      ) : (
        <span>
          <LinkedText label={line.label} segments={line.segments} />
        </span>
      )}
    </li>
  ))
}

/** Si hay recompensas que enseñar: XP, kamas, objetos, tramos de nivel o notas. */
export const hasRewards = (rewards: QuestFactsData['rewards']) =>
  Boolean(rewards.xp || rewards.kamas) ||
  rewards.items.length > 0 ||
  Boolean(rewards.levels?.length) ||
  rewards.notes.length > 0

type RewardLevel = NonNullable<QuestFactsData['rewards']['levels']>[number]

/**
 * Un tramo de nivel de la recompensa (DESIGN.md, Quest header): «Nivel 1 a 109» y, en la
 * misma línea, su XP, sus kamas y sus objetos, sin bolsa: cada tramo da uno o dos. La lista
 * lleva el tramo de nombre, y la etiqueta visible no se lee dos veces.
 */
function LevelRewards({ level }: { level: RewardLevel }) {
  const label = s.levelRange(level.levelMin, level.levelMax)
  return (
    <li className="rew-level">
      <span className="rew-level__range" aria-hidden="true">
        {label}
      </span>
      <ul role="list" className="rew-level__rows" aria-label={label}>
        {level.xp != null && (
          <li className="row">
            <IconWell icon="xp" />
            <span>
              <Amount value={level.xp} /> {s.xp}
            </span>
          </li>
        )}
        {level.kamas != null && (
          <li className="row">
            <IconWell icon="kamas" />
            <span>
              <Amount value={level.kamas} /> {s.kamas}
            </span>
          </li>
        )}
        {level.items.map((reward) => (
          <RewardItemRow key={reward.item.name} reward={reward} />
        ))}
      </ul>
    </li>
  )
}

/**
 * Las filas de Recompensas: la XP, los kamas, la bolsa con los objetos (o un grupo por tramo
 * de nivel) y las notas. bagId nombra la lista de la bolsa para su botón; sin él, los objetos van a
 * la vista (la página del logro, donde sobra el sitio).
 */
export function RewardRows({
  rewards,
  bagId,
}: {
  rewards: QuestFactsData['rewards']
  bagId?: string
}) {
  const xp = rewards.xp
  return (
    <>
      {xp && (
        <li className="row">
          <IconWell icon="xp" />
          <span>
            {xp.min != null && (
              <>
                <Amount value={xp.min} /> {s.xpRangeJoin}{' '}
              </>
            )}
            <Amount value={xp.max} /> {s.xp}
          </span>
        </li>
      )}
      {rewards.kamas != null && (
        <li className="row">
          <IconWell icon="kamas" />
          <span>
            <Amount value={rewards.kamas} /> {s.kamas}
          </span>
        </li>
      )}
      {bagId
        ? rewards.items.length > 0 && <RewardBag id={bagId} items={rewards.items} />
        : rewards.items.map((reward) => <RewardItemRow key={reward.item.name} reward={reward} />)}
      {rewards.levels?.map((level) => (
        <LevelRewards key={level.levelMin} level={level} />
      ))}
      {rewards.notes.map((note) => (
        <li key={note} className="row">
          <span>
            {rewards.noteLinks?.[note] ? <a href={rewards.noteLinks[note]}>{note}</a> : note}
          </span>
        </li>
      ))}
    </>
  )
}

/**
 * Prerrequisitos, Necesitarás y Recompensas en una banda (.facts) que mide su columna:
 * una debajo de otra en el móvil; con sitio, las dos primeras lado a lado y Recompensas
 * debajo. Con los iconos del juego en sus huecos (DESIGN.md, Quest header). Una parte sin
 * filas no se pinta; sin ninguna, nada. Necesitarás va en dos listas: los objetos, que
 * copian su nombre, y debajo las notas, más juntas; las notas y la bolsa no copian nada. La
 * ficha de la página del logro usa las mismas filas (PrerequisiteRows, RewardRows).
 */
export function QuestFacts({
  facts,
  headingLevel = 1,
}: {
  facts: QuestFactsData
  headingLevel?: 1 | 2
}) {
  const Sub = `h${headingLevel + 1}` as 'h2' | 'h3'
  const id = useId()
  const { prerequisites, needs, rewards } = facts
  const hasNeeds = needs.items.length > 0 || needs.notes.length > 0
  const withRewards = hasRewards(rewards)
  if (prerequisites.length === 0 && !hasNeeds && !withRewards) return null

  return (
    <div className="qhead__facts">
      <div className="facts">
        {prerequisites.length > 0 && (
          <section aria-labelledby={`${id}-pre`}>
            <Sub id={`${id}-pre`}>{s.prerequisites}</Sub>
            <ul role="list">
              <PrerequisiteRows lines={prerequisites} />
            </ul>
          </section>
        )}
        {hasNeeds && (
          <section aria-labelledby={`${id}-nec`}>
            <Sub id={`${id}-nec`}>{s.needs}</Sub>
            {needs.items.length > 0 && (
              <ul role="list" className="needs__items">
                {needs.items.map(({ item, quantity, detail, quest }, index) => (
                  // Dos filas pueden llamarse igual: una nota puede nombrar otro objeto con el
                  // nombre corregido de uno de la lista. Uno de misión no se copia: sin
                  // copyhost y con el nombre en texto.
                  <li key={`${index}-${item.name}`} className={quest ? 'row' : 'row copyhost'}>
                    <IconWell image={item.icon} />
                    <span>
                      {quantity != null && (
                        <>
                          <b>{s.quantity(quantity)}</b>{' '}
                        </>
                      )}
                      {quest ? item.name : <CopyName name={item.name} />}
                      {detail && (
                        <>
                          {' '}
                          <span className="needs__detail">({detail})</span>
                        </>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {needs.notes.length > 0 && (
              <ul role="list" className="needs__notes">
                {needs.notes.map((note) => (
                  <li key={note.label} className="row">
                    <NoteSlot note={note} />
                    <span>
                      {note.quantity != null && <b>{s.quantity(note.quantity)} </b>}
                      <LinkedText label={note.label} href={note.href} segments={note.segments} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        {withRewards && (
          <section aria-labelledby={`${id}-rec`} className="qhead__rewards">
            <Sub id={`${id}-rec`}>{s.rewards}</Sub>
            <ul role="list" className="qhead__rew">
              <RewardRows rewards={rewards} bagId={`${id}-bag`} />
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}
