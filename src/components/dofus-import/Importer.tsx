'use client'

import {
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from 'react'

import type { Character } from '@/components/members/personaje/CharacterForm'
import { useActiveId } from '@/components/members/personaje/regroup'
import { StaticImg } from '@/components/site/StaticImg'
import { Dialog } from '@/components/ui/Dialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { prepareToast, showToast } from '@/components/ui/toast'
import { openCatalog, type ReadingData } from '@/lib/dofus-import/catalog'
import { captureStore, counts, pendingOf } from '@/lib/dofus-import/client/captures'
import { saveQuests, type SaveResult, type Unfinished } from '@/lib/dofus-import/client/save'
import { combine } from '@/lib/dofus-import/combine'
import { pullIfBound } from '@/lib/progress-sync/bound'

import { CaptureList } from './CaptureList'
import { CharacterPick } from './CharacterPick'
import { HowTo } from './HowTo'
import { ImportResult } from './ImportResult'
import { importStrings as s } from './import-strings'

const EMPTY: ReadonlyMap<number, boolean> = new Map()

type Saved = Extract<SaveResult, { status: 'ok' }> & { name: string }

/**
 * «Importar desde Dofus»: el jugador suelta capturas del juego, se leen en su navegador y las
 * misiones que confirma se marcan en el personaje que elige, en una importación que se puede
 * deshacer. `chosen`: el personaje con el que se llegó; sin él, el activo de este navegador.
 */
export function Importer({
  data,
  characters,
  chosen,
  next,
}: {
  data: ReadingData
  characters: Character[]
  chosen?: string
  next?: string
}) {
  const [catalog] = useState(() => openCatalog(data))
  const [store] = useState(() =>
    captureStore(async () => {
      const { createReader } = await import('@/lib/dofus-import/client/engine')
      return createReader(catalog)
    }),
  )
  const captures = useSyncExternalStore(store.subscribe, store.get, store.get)
  const [choices, setChoices] = useState(EMPTY)
  const activeId = useActiveId()
  const [picked, setPicked] = useState(chosen)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  // Lo guardado sigue pintado mientras el diálogo se cierra.
  const [saved, setSaved] = useState<Saved | null>(null)
  const [done, setDone] = useState(false)
  const unfinished = useRef<Unfinished | undefined>(undefined)
  const fileRef = useRef<HTMLInputElement>(null)
  const chooseRef = useRef<HTMLButtonElement>(null)
  const moreRef = useRef<HTMLButtonElement>(null)

  const find = (id: string | null | undefined) => characters.find((c) => c.id === id)
  const target =
    find(picked) ?? find(activeId) ?? characters.find((c) => c.isDefault) ?? characters[0]!

  const pending = pendingOf(captures)
  const result = useMemo(() => {
    const reads = captures.filter(counts).flatMap(({ read }) => read ?? [])
    return reads.length > 0 ? combine(reads, catalog, choices) : null
  }, [captures, catalog, choices])

  // Los lectores viven en el navegador, fuera de React: se cierran al salir de la página.
  useEffect(() => {
    prepareToast()
    return () => store.close()
  }, [store])

  function add(files: Iterable<File>) {
    if (saving) return
    const { added, repeated } = store.add(files)
    setError('')
    if (repeated > 0) showToast(s.upload.repeated(repeated))
    else if (added === 0) showToast(s.upload.notImages)
  }

  const dropping = useDroppedImages(add)

  function restart() {
    store.clear()
    setChoices(EMPTY)
    setError('')
    unfinished.current = undefined
    // El botón que lo pidió se va con la lista.
    requestAnimationFrame(() => chooseRef.current?.focus())
  }

  function remove(id: number) {
    const last = captures.length === 1
    store.remove(id)
    requestAnimationFrame(() => (last ? chooseRef : moreRef).current?.focus())
  }

  async function save() {
    if (!result || saving) return
    const { id, name } = target
    setSaving(true)
    setError('')
    const outcome = await saveQuests([...result.quests.keys()], {
      fetcher: (input, init) => fetch(input, init),
      profile: id,
      unfinished: unfinished.current,
    })
    setSaving(false)
    if (outcome.status === 'ok') {
      unfinished.current = undefined
      if (outcome.added > 0) pullIfBound(id)
      setSaved({ ...outcome, name })
      setDone(true)
      return
    }
    unfinished.current = outcome.unfinished
    setError(errorText(outcome.status, name))
  }

  return (
    <>
      <CharacterPick
        characters={characters}
        selected={target.id}
        disabled={saving}
        onPick={setPicked}
      />
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        hidden
        onChange={(event) => {
          add([...(event.target.files ?? [])])
          // La misma imagen, elegida otra vez, vuelve a avisar.
          event.target.value = ''
        }}
      />
      {captures.length === 0 ? (
        <div className="imp-start">
          <HowTo />
          <DropZone chooseRef={chooseRef} onChoose={() => fileRef.current?.click()} />
        </div>
      ) : (
        <div className="imp-two">
          <CaptureList
            captures={captures}
            catalog={catalog}
            disabled={saving}
            moreRef={moreRef}
            onMore={() => fileRef.current?.click()}
            onRestart={restart}
            onRemove={remove}
            onRetry={store.retry}
            onAccept={(id) => {
              store.accept(id)
              moreRef.current?.focus()
            }}
          />
          {result ? (
            <ImportResult
              result={result}
              catalog={catalog}
              choices={choices}
              reading={pending > 0}
              disabled={saving}
              onChoose={(id, on) => setChoices((now) => new Map(now).set(id, on))}
            />
          ) : (
            <NoResult reading={pending > 0} />
          )}
        </div>
      )}
      {result && (
        <div className="imp-bar">
          <div className="imp-bar__in">
            {error ? (
              <p className="imp-bar__error" role="alert">
                {error}
              </p>
            ) : (
              <p>{s.save.into(target.name)}</p>
            )}
            <button
              type="button"
              className="mb-btn mb-btn--primary"
              disabled={result.quests.size === 0 || pending > 0 || saving}
              aria-busy={saving}
              onClick={() => void save()}
            >
              {saving
                ? s.save.saving
                : pending > 0
                  ? s.save.reading
                  : s.save.submit(result.quests.size)}
            </button>
          </div>
        </div>
      )}
      <div className="imp-drop" data-on={dropping ? '' : undefined} aria-hidden="true">
        <p>{s.upload.dropNow}</p>
      </div>
      <DoneDialog
        open={done}
        saved={saved}
        next={next}
        onClose={() => {
          setDone(false)
          restart()
        }}
      />
    </>
  )
}

export default Importer

/** Lo que se pega con Ctrl V o se suelta en cualquier parte de la página. */
function useDroppedImages(add: (files: Iterable<File>) => void): boolean {
  const [dropping, setDropping] = useState(false)
  const received = useEffectEvent(add)

  // El portapapeles y el arrastre son del navegador: llegan a `window`, no a un componente.
  useEffect(() => {
    const stop = new AbortController()
    const { signal } = stop
    const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false
    // Entrar en un hijo avisa antes que salir del padre: se cuentan.
    let depth = 0
    const settle = (next: number) => {
      depth = Math.max(0, next)
      setDropping(depth > 0)
    }
    window.addEventListener(
      'paste',
      (event) => {
        const files = [...(event.clipboardData?.files ?? [])]
        if (files.length === 0) return
        event.preventDefault()
        received(files)
      },
      { signal },
    )
    window.addEventListener('dragenter', (event) => hasFiles(event) && settle(depth + 1), {
      signal,
    })
    window.addEventListener('dragleave', (event) => hasFiles(event) && settle(depth - 1), {
      signal,
    })
    window.addEventListener('dragover', (event) => hasFiles(event) && event.preventDefault(), {
      signal,
    })
    window.addEventListener(
      'drop',
      (event) => {
        if (!hasFiles(event)) return
        event.preventDefault()
        settle(0)
        received([...(event.dataTransfer?.files ?? [])])
      },
      { signal },
    )
    return () => stop.abort()
  }, [])

  return dropping
}

function DropZone({
  chooseRef,
  onChoose,
}: {
  chooseRef: RefObject<HTMLButtonElement | null>
  onChoose: () => void
}) {
  return (
    <div className="imp-zone">
      <StaticImg src="/img/game/mision.webp" width={46} height={46} />
      <p className="imp-zone__title">{s.upload.drop}</p>
      <p className="imp-zone__hint">
        {s.upload.paste.before} <kbd>{s.upload.paste.keys}</kbd>. {s.upload.paste.after}
      </p>
      <button ref={chooseRef} type="button" className="mb-btn mb-btn--primary" onClick={onChoose}>
        {s.upload.choose}
      </button>
    </div>
  )
}

function NoResult({ reading }: { reading: boolean }) {
  if (!reading) {
    return (
      <EmptyState boxed title={s.result.nothing}>
        {s.result.nothingHint}
      </EmptyState>
    )
  }
  return (
    <section>
      <h2 className="imp-h">{s.result.waiting}</h2>
      <p className="imp-sub">{s.result.waitingHint}</p>
    </section>
  )
}

function DoneDialog({
  open,
  saved,
  next,
  onClose,
}: {
  open: boolean
  saved: Saved | null
  next?: string
  onClose: () => void
}) {
  return (
    <Dialog open={open} onClose={onClose} titleId="imp-done-h">
      {saved && (
        <div className="dlg__in mb-dialog__in">
          <h2 className="mb-dialog__title" id="imp-done-h">
            {s.done.title(saved.added)}
          </h2>
          <div className="mb-copy">
            <p>{saved.added > 0 ? s.done.body(saved.name) : s.done.none(saved.name)}</p>
            {saved.added > 0 && saved.already > 0 && <p>{s.done.already(saved.already)}</p>}
            {saved.added > 0 && <p>{s.done.undo}</p>}
          </div>
          <div className="mb-dialog__act">
            <button type="button" className="mb-btn mb-btn--ghost" onClick={onClose}>
              {s.done.more}
            </button>
            <a className="mb-btn mb-btn--primary" href={next ?? '/cuenta/personaje'}>
              {next ? s.done.next : s.done.characters}
            </a>
          </div>
        </div>
      )}
    </Dialog>
  )
}

function errorText(status: Exclude<SaveResult['status'], 'ok'>, name: string): string {
  if (status === 'session') return s.save.session
  if (status === 'read-only') return s.save.readOnly(name)
  if (status === 'full') return s.save.full(name)
  return s.save.failed
}
