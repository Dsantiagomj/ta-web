import { labelIcon } from '@/components/game/game-icons'
import { Checkbox } from '@/components/ui/Checkbox'
import { EmptyState } from '@/components/ui/EmptyState'
import { Picture } from '@/components/ui/Picture'
import { Bone } from '@/components/ui/Skeleton'
import type { ChecklistView, TotalRowView } from '@/lib/checklists/page'
import { stepOrder, totalsPagePath } from '@/lib/checklists/step-url'
import { checklistPageStrings as s } from '@/lib/checklists/strings'
import { formatAmount } from '@/lib/guides/display'
import { fold } from '@/lib/text/fold'

import { needName, NeedOptions, needOptions, soleCopyhost } from './Needs'
import { GameIcon, SEARCH_ICON } from './icons'
import { progressStrings as p } from './progress-strings'

function TotalSlot({ row, category }: { row: TotalRowView; category: string }) {
  const file = row.kind === 'label' ? labelIcon(row.name, category) : undefined
  return (
    <li
      className={`ck-slot${soleCopyhost(row) ? ' copyhost' : ''}`}
      data-ck-slot={row.key}
      data-steps={row.steps.join(' ')}
      {...(row.prerequisites?.length && { 'data-pre': row.prerequisites.join(' ') })}
      data-cat={category}
      data-search={fold(
        needOptions(row)
          .map((option) => option.name)
          .join(' '),
      )}
    >
      <span className="ck-slot__w copywell" aria-hidden="true">
        {row.kind === 'item' && row.icon && <Picture image={row.icon} alt="" />}
        {file && <GameIcon file={file} px={48} />}
        <span className="ck-slot__q">
          {needOptions(row)
            .map((option) => formatAmount(option.quantity))
            .join(' / ')}
        </span>
      </span>
      <Checkbox
        className="ck-slot__chk ck-js"
        aria-label={p.own(needName(row))}
        disabled
        data-ck-wait
      />
      <span className="ck-slot__n">
        <NeedOptions row={row} amounts="hidden" />
      </span>
      {row.group && <span className="ck-slot__g">{row.group}</span>}
      <span className="ck-slot__s">{s.totalsSteps(row.steps)}</span>
    </li>
  )
}

/**
 * El hueco de Objetos en la página, hasta que la isla los trae al abrir su pestaña: en una
 * checklist larga son miles de elementos que casi nadie abre. Con la misma introducción que
 * Totals, para que al llegar nada se mueva; sin JavaScript, el enlace a su página.
 */
export function TotalsPlaceholder({ slug }: { slug: string }) {
  return (
    <div className="ck-pad" data-ck-totals>
      <h2 className="sr-only">{s.tabs.items}</h2>
      <p className="ck-text ck-intro">{s.totalsIntro}</p>
      <a className="ck-btn ck-nojs" href={totalsPagePath(slug)} rel="nofollow">
        {s.totalsOpen}
      </a>
      <div className="ck-hold ck-hold--totals">
        <p className="sr-only" role="status" data-ck-totals-status />
        <div className="ck-hold__bones" aria-hidden="true">
          <Bone className="ck-hold__find" />
          <Bone className="ck-hold__h" />
          <div className="ck-slots">
            {Array.from({ length: 12 }, (_, index) => (
              <Bone key={index} className="ck-hold__slot" />
            ))}
          </div>
        </div>
        <p className="ck-hold__late">{s.totalsLate}</p>
        <div className="ck-hold__fail">
          <p role="alert" data-ck-totals-alert />
          <button type="button" className="ck-btn" data-ck-totals-retry>
            {s.retry}
          </button>
        </div>
      </div>
    </div>
  )
}

type SlotGroup = 'soon' | 'later' | 'used'

/**
 * Objetos: todo lo que piden los pasos, sumado por objeto, en «Tus próximos pasos» (lo que
 * piden los cinco próximos pasos pendientes), «Más adelante» y «Ya utilizados» (lo de los
 * pasos hechos). Sin progreso, como lo pinta el servidor: nada utilizado. La isla mueve cada
 * objeto a su grupo y filtra por categoría.
 */
export function Totals({ view }: { view: ChecklistView }) {
  const soon = new Set(view.soonSteps)
  const rows = view.totals
    .flatMap((group) => group.rows.map((row) => ({ row, category: group.category ?? 'other' })))
    .sort((a, b) => Math.min(...a.row.steps) - Math.min(...b.row.steps))
  const inGroup = (group: SlotGroup) =>
    group === 'used'
      ? []
      : rows.filter(({ row }) => row.steps.some((n) => soon.has(n)) === (group === 'soon'))
  const groups: SlotGroup[] = ['soon', 'later', 'used']
  return (
    <div className="ck-pad" data-ck-order={stepOrder(view.steps.map((step) => step.stepId))}>
      <h2 className="sr-only">{s.tabs.items}</h2>
      <p className="ck-text ck-intro">{s.totalsIntro}</p>
      <label className="ck-search ck-find ck-isearch">
        <span className="sr-only">{p.itemSearchLabel}</span>
        {SEARCH_ICON}
        <input type="search" placeholder={p.itemSearch} autoComplete="off" data-ck-iq />
      </label>
      <p className="sr-only" role="status" data-ck-istatus />
      <div className="ck-itools ck-js">
        <div className="ck-cats" role="group" aria-label={p.categories}>
          <button
            type="button"
            className="ck-cat"
            aria-pressed="true"
            data-ck-cat=""
            disabled
            data-ck-wait
          >
            {p.allCategories}
          </button>
          {view.totals.map((group) => (
            <button
              key={group.title}
              type="button"
              className="ck-cat"
              aria-pressed="false"
              data-ck-cat={group.category ?? 'other'}
              disabled
              data-ck-wait
            >
              {group.title}
            </button>
          ))}
        </div>
        <label className="ck-switch">
          <Checkbox defaultChecked data-ck-pending disabled data-ck-wait />
          {p.pendingOnly}
        </label>
      </div>
      <div className="ck-groups">
        {groups.map((group) => {
          const slots = inGroup(group)
          return (
            <section
              key={group}
              className={`ck-group ck-group--${group}`}
              aria-labelledby={`ck-g-${group}`}
              data-ck-group={group}
              hidden={!slots.length}
            >
              <h3 className="ck-micro ck-gh" id={`ck-g-${group}`}>
                {p.groups[group]} <span data-ck-gc>{p.groupCount(slots.length)}</span>
              </h3>
              <ul className="ck-slots" role="list">
                {slots.map(({ row, category }) => (
                  <TotalSlot key={`${category}:${row.key}`} row={row} category={category} />
                ))}
              </ul>
            </section>
          )
        })}
      </div>
      <EmptyState data-ck-iempty hidden />
    </div>
  )
}
