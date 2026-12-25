import { useId, useRef, useState } from 'react'

import { call } from '@/components/game/comments/call'

import { SEARCH } from './icons'
import { targetText } from './logic'
import { TargetArt } from './PostRow'
import { targetStrings as s } from './publish-strings'
import { SearchBox } from './SearchBox'
import type { BoardTarget } from './types'

/** Para qué se busca gente, por su nombre: en la página del tablero ningún paso lo dice. */
export function TargetPicker({ onPick }: { onPick: (target: BoardTarget) => void }) {
  const id = useId()
  const [found, setFound] = useState<BoardTarget[] | 'error' | null>(null)
  // Solo vale la respuesta de lo último que se escribió.
  const latest = useRef('')

  const search = async (text: string) => {
    latest.current = text
    if (!text) return setFound(null)
    const { status, data } = await call<{ targets: BoardTarget[] }>(
      `/api/tablero/destinos?${new URLSearchParams({ q: text })}`,
    )
    if (latest.current === text) setFound(status === 200 && data ? data.targets : 'error')
  }

  return (
    <div className="tb-form">
      <div className="tb-field">
        <label htmlFor={id}>{s.label}</label>
        <SearchBox id={id} icon={SEARCH} placeholder={s.placeholder} onSearch={search} />
      </div>
      <div role="status">
        {found === 'error' ? (
          <p className="tb-err">{s.failed}</p>
        ) : (
          found?.length === 0 && <p className="tb-quiet">{s.none}</p>
        )}
      </div>
      {Array.isArray(found) && found.length > 0 && (
        <ul className="tb-opts tb-found" aria-label={s.results}>
          {found.map((target) => (
            <li key={`${target.kind}:${target.ref}`}>
              <button type="button" className="tb-opt" onClick={() => onPick(target)}>
                <TargetArt target={target} size="sm" />
                <span>
                  <b>{target.name}</b>
                  <small>{targetText(target)}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
