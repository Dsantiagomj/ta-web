'use client'

import { CloseIcon, PlusIcon } from '@/components/admin/quest-picker/icons'
import { MAX_PATHS, MIN_PATHS } from '@/lib/achievements/route-model'
import { achievementStrings } from '@/lib/achievements/strings'

const t = achievementStrings.editor

interface PathsEditorProps {
  paths: string[]
  /** Por qué las vías no se pueden guardar, si no se pueden. */
  problem: string | null
  onToggle: (on: boolean) => void
  onRename: (lane: number, name: string) => void
  onAdd: () => void
  onRemove: (lane: number) => void
}

/** El interruptor «El logro se divide en vías» y los nombres de las vías como fichas editables. */
export function PathsEditor({
  paths,
  problem,
  onToggle,
  onRename,
  onAdd,
  onRemove,
}: PathsEditorProps) {
  const on = paths.length > 0
  return (
    <>
      <label className="ta-switch">
        <input checked={on} onChange={(event) => onToggle(event.target.checked)} type="checkbox" />
        {t.splitSwitch}
      </label>
      {on ? (
        <div className="ta-paths">
          <span className="ta-paths__label">{t.pathsLabel}</span>
          {paths.map((name, lane) => (
            // Las vías no tienen id propio que importe: solo su orden y su nombre.
            <span
              className="ta-path-chip"
              key={lane}
              style={{ ['--lane' as string]: `var(--ta-lane-${lane + 1})` }}
            >
              <b>{lane + 1}</b>
              <input
                aria-label={t.pathName(lane + 1)}
                onChange={(event) => onRename(lane, event.target.value)}
                type="text"
                value={name}
              />
              {paths.length > MIN_PATHS ? (
                <button
                  aria-label={`${t.removePath}: ${name || t.unnamedPath}`}
                  onClick={() => onRemove(lane)}
                  type="button"
                >
                  <CloseIcon size={12} />
                </button>
              ) : null}
            </span>
          ))}
          {paths.length < MAX_PATHS ? (
            <button className="ta-btn ta-btn--ghost" onClick={onAdd} type="button">
              <PlusIcon size={14} />
              {t.addPath}
            </button>
          ) : null}
          {problem ? (
            <p className="ta-paths__problem" role="alert">
              {problem}
            </p>
          ) : null}
        </div>
      ) : null}
    </>
  )
}
