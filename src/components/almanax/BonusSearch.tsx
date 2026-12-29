/* eslint-disable @next/next/no-img-element -- iconos del juego de public/, con tamaño fijo */
import { useDeferredValue, useEffect, useMemo, useState } from 'react'

import { SearchIcon } from '@/components/site/icons'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { showToast } from '@/components/ui/toast'
import { BONUS_GROUPS, type BonusGroup } from '@/lib/almanax/bonus-groups'
import { bonusIcon } from '@/lib/almanax/bonus-icons'
import { calendarFile } from '@/lib/almanax/calendar-file'
import { ALMANAX_YEAR_URL } from '@/lib/almanax/path'
import { nextOfEach, searchDays } from '@/lib/almanax/search'
import type { AlmanaxDay } from '@/lib/almanax/types'
import { apiFetch } from '@/lib/site/api-fetch'

import { DayHits } from './DayHits'
import { finderStrings } from './finder-strings'
import { searchStrings as s } from './search-strings'
import { almanaxStrings } from './strings'

/** Los días que salen de una vez: tres filas de tres. */
const STEP = 9

function save(days: AlmanaxDay[]): void {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([calendarFile(days, Date.now())], { type: 'text/calendar' }),
  )
  link.download = 'almanax.ics'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  showToast(s.saved(days.length))
}

/** El buscador de bonus: por palabras y por tipo, en los días que se saben de hoy en adelante. */
export default function BonusSearch({
  today,
  onOpen,
  onRefused,
}: {
  today: string
  onOpen: (date: string) => void
  /** El servidor no da los días: sin sesión o sin Premium. Siempre la misma función. */
  onRefused: () => void
}) {
  const [year, setYear] = useState<AlmanaxDay[] | 'loading' | 'failed'>('loading')
  const [attempt, setAttempt] = useState(0)
  const [text, setText] = useState('')
  const [group, setGroup] = useState<BonusGroup | null>(null)
  const [limit, setLimit] = useState(STEP)
  const written = useDeferredValue(text)

  // Pide los días al servidor, y otra vez con «Probar de nuevo».
  useEffect(() => {
    let live = true
    void apiFetch<{ days: AlmanaxDay[] }>(ALMANAX_YEAR_URL).then(({ ok, status, data }) => {
      if (!live) return
      if (status === 401 || status === 403) onRefused()
      else setYear(ok && data ? data.days : 'failed')
    })
    return () => {
      live = false
    }
  }, [attempt, onRefused])

  const searching = group !== null || written.trim() !== ''
  const found = useMemo(() => {
    if (!Array.isArray(year)) return []
    const coming = year.filter(({ date }) => date >= today)
    return searching ? searchDays(coming, { text: written, group }) : nextOfEach(coming)
  }, [year, today, searching, written, group])

  const pick = (next: BonusGroup | null) => {
    setGroup(next)
    setLimit(STEP)
  }
  const write = (next: string) => {
    setText(next)
    setLimit(STEP)
  }

  return (
    <div className="ax-search">
      <div className="ax-search__top">
        <h2 id="ax-find">{finderStrings.title}</h2>
        <label className="ax-field">
          <SearchIcon />
          <span className="sr-only">{s.field}</span>
          <input
            type="search"
            autoComplete="off"
            placeholder={s.placeholder}
            value={text}
            onChange={(event) => write(event.target.value)}
          />
        </label>
      </div>
      <div className="ax-kinds" role="group" aria-label={s.groups}>
        <button type="button" aria-pressed={group === null} onClick={() => pick(null)}>
          {s.all}
        </button>
        {BONUS_GROUPS.map((one) => (
          <button
            key={one}
            type="button"
            aria-pressed={group === one}
            onClick={() => pick(group === one ? null : one)}
          >
            <img src={bonusIcon(one)} width={24} height={24} alt="" />
            {s.group[one]}
          </button>
        ))}
      </div>
      {year === 'failed' ? (
        <EmptyState
          boxed
          title={s.failed}
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setYear('loading')
                setAttempt(attempt + 1)
              }}
            >
              {almanaxStrings.calendar.retry}
            </Button>
          }
        />
      ) : (
        year !== 'loading' && (
          <div className="ax-found">
            <div className="ax-found__head">
              <h3 aria-live="polite">
                {!searching ? s.each : found.length > 0 ? s.found(found.length) : s.none}
              </h3>
              {searching && found.length > 0 && (
                <Button variant="secondary" onClick={() => save(found)}>
                  {s.save}
                </Button>
              )}
            </div>
            {found.length > 0 ? (
              <DayHits
                key={`${group} ${written}`}
                today={today}
                days={found.slice(0, limit)}
                onOpen={onOpen}
              />
            ) : (
              <EmptyState
                boxed
                action={
                  <Button
                    variant="secondary"
                    onClick={() => {
                      write('')
                      pick(null)
                    }}
                  >
                    {s.clear}
                  </Button>
                }
              >
                {s.noneHint}
              </EmptyState>
            )}
            {found.length > limit && (
              <Button variant="secondary" onClick={() => setLimit(limit + STEP)}>
                {s.more}
              </Button>
            )}
          </div>
        )
      )}
    </div>
  )
}
