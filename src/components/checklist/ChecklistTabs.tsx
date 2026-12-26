import type { ChecklistView } from '@/lib/checklists/page'
import { checklistPageStrings as s } from '@/lib/checklists/strings'

import { DOTS, SEARCH_ICON, SLIDERS } from './icons'
import { progressStrings as p } from './progress-strings'

/** Las pestañas: sin JavaScript son enlaces a cada parte, que se ven una debajo de otra. */
export function ChecklistTabs({ view }: { view: ChecklistView }) {
  const tab = (id: string, label: string, badge?: number) => (
    <a className="ck-seg__b hit-target" href={`#ck-p-${id}`} data-tab={id} key={id}>
      {label}
      {badge ? <span className="ck-badge">{badge}</span> : null}
    </a>
  )
  return (
    <div className="ck-tabsrow">
      <nav className="ck-seg ck-tabs" aria-label={s.tabsLabel} data-ck-tabs>
        {tab('diario', s.tabs.diary)}
        {view.prerequisites.shown &&
          tab('pre', s.tabs.prerequisites, view.prerequisites.count || undefined)}
        {view.totalsCount > 0 && tab('obj', s.tabs.items, view.totalsCount)}
      </nav>
      <label className="ck-search ck-find">
        <span className="sr-only">{s.searchLabel}</span>
        {SEARCH_ICON}
        <input
          type="search"
          placeholder={s.search}
          autoComplete="off"
          data-ck-q
          data-short={s.searchShort}
        />
      </label>
      <div className="ck-tools ck-js">
        <button
          type="button"
          className="ck-iconbtn"
          aria-label={p.settings}
          title={p.settings}
          aria-haspopup="dialog"
          aria-expanded="false"
          data-ck-settings
          disabled
          data-ck-wait
        >
          {SLIDERS}
        </button>
        <button
          type="button"
          className="ck-iconbtn"
          aria-label={p.more}
          aria-expanded="false"
          aria-controls="ck-more"
          data-ck-more
          disabled
          data-ck-wait
        >
          {DOTS}
        </button>
        <div className="ck-more" id="ck-more" hidden>
          <button type="button" className="ck-ghost" data-ck-tool="backup">
            {p.backup}
          </button>
          <button type="button" className="ck-ghost" data-ck-tool="reset">
            {p.reset}
          </button>
        </div>
      </div>
    </div>
  )
}
