'use client'

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from 'react'

import type { Character } from '@/components/members/personaje/CharacterForm'
import { useActiveId } from '@/components/members/personaje/regroup'
import { Dialog } from '@/components/ui/Dialog'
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
import { groupsOf, resultView } from './result-view'
import { CountPanel, DonePanel, StartPanel, type Saved } from './SidePanel'
import { useDroppedImages } from './use-dropped-images'
import { isStill } from './world/fog'
import { zoneOfRead, zoneStates } from './world/map-view'
import { WorldMap, type Phase } from './world/WorldMap'
import { zoneOf, type Zone } from './world/zones'
import { ZoneDialog } from './ZoneDialog'

const EMPTY: ReadonlyMap<number, boolean> = new Map()

/** La zona abierta, o un grupo que no está en el mapa. */
interface Inside {
  title: string
  groups: readonly number[]
  zone: Zone | null
}

/**
 * «Importar desde Dofus»: el jugador suelta capturas del juego, se leen en su navegador y encienden
 * el mapamundi; las misiones que confirma se marcan en el personaje que elige, en una importación
 * que se puede deshacer. `head`: la vuelta y el título, del servidor. `chosen`: el personaje con el
 * que se llegó; sin él, el activo de este navegador.
 */
export function Importer({
  head,
  data,
  characters,
  chosen,
  next,
}: {
  head: ReactNode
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
  const [picking, setPicking] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState<Saved | null>(null)
  // La zona sigue pintada mientras su diálogo se cierra.
  const [inside, setInside] = useState<Inside | null>(null)
  const [insideOpen, setInsideOpen] = useState(false)
  const unfinished = useRef<Unfinished | undefined>(undefined)
  const fileRef = useRef<HTMLInputElement>(null)
  const chooseRef = useRef<HTMLButtonElement>(null)
  const moreRef = useRef<HTMLButtonElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)

  const find = (id: string | null | undefined) => characters.find((c) => c.id === id)
  const target =
    find(picked) ?? find(activeId) ?? characters.find((c) => c.isDefault) ?? characters[0]!

  const pending = pendingOf(captures)
  const phase: Phase = saved
    ? 'done'
    : captures.length === 0
      ? 'start'
      : pending > 0
        ? 'reading'
        : 'review'
  const { result, view, states } = useMemo(() => {
    const reads = captures.filter(counts).flatMap(({ read }) => read ?? [])
    if (reads.length === 0) return { result: null, view: null, states: [] }
    const result = combine(reads, catalog, choices)
    const view = resultView(result, catalog)
    return { result, view, states: zoneStates(view) }
  }, [captures, catalog, choices])

  // Mientras se lee, la cámara va a la última que encendió algo; después, a la que se abra.
  const lastRead = [...captures]
    .reverse()
    .find((capture) => counts(capture) && zoneOfRead(capture.read, catalog) !== null)
  const aim = insideOpen
    ? (inside?.zone ?? null)
    : phase === 'reading'
      ? zoneOfRead(lastRead?.read, catalog)
      : null

  // Los lectores viven en el navegador, fuera de React: se cierran al salir de la página.
  useEffect(() => {
    prepareToast()
    return () => store.close()
  }, [store])

  /** Lo que se pulsó se va con su panel: el foco pasa a lo que ocupa su sitio, junto al mapa. */
  function moveTo(target: RefObject<HTMLElement | null>) {
    requestAnimationFrame(() => {
      target.current?.focus({ preventScroll: true })
      target.current?.scrollIntoView({
        behavior: isStill() ? 'instant' : 'smooth',
        block: 'nearest',
      })
    })
  }

  function add(files: Iterable<File>) {
    if (saving) return
    // Con lo anterior ya importado, las nuevas empiezan otra vez.
    if (saved) clear()
    const first = store.get().length === 0
    const { added, repeated } = store.add(files)
    setError('')
    if (repeated > 0) showToast(s.upload.repeated(repeated))
    else if (added === 0) showToast(s.upload.notImages)
    if (first && added > 0) moveTo(headingRef)
  }

  const dropping = useDroppedImages(add)

  function clear() {
    store.clear()
    setChoices(EMPTY)
    setError('')
    setSaved(null)
    unfinished.current = undefined
  }

  function restart() {
    clear()
    moveTo(chooseRef)
  }

  function remove(id: number) {
    const last = captures.length === 1
    store.remove(id)
    if (last) moveTo(chooseRef)
    else requestAnimationFrame(() => moreRef.current?.focus())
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
      if (outcome.changed) pullIfBound(id)
      setSaved({ ...outcome, name })
      moveTo(headingRef)
      return
    }
    unfinished.current = outcome.unfinished
    setError(errorText(outcome.status, name))
  }

  function open(next: Inside) {
    setInside(next)
    setInsideOpen(true)
  }
  const choose = (id: number, on: boolean) => setChoices((now) => new Map(now).set(id, on))
  const choosing = () => fileRef.current?.click()

  return (
    <div className="imp" data-phase={phase}>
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
      <section className="imp-scene" aria-label={s.title}>
        <div className="imp-side">
          {head}
          {phase === 'start' && (
            <StartPanel
              characters={characters}
              selected={target.id}
              chooseRef={chooseRef}
              onPick={setPicked}
              onChoose={choosing}
            />
          )}
          {(phase === 'reading' || phase === 'review') && (
            <CountPanel
              view={view}
              total={result?.total ?? null}
              reading={phase === 'reading'}
              target={target}
              headingRef={headingRef}
              onChange={characters.length > 1 && !saving ? () => setPicking(true) : undefined}
            />
          )}
          {saved && (
            <DonePanel saved={saved} next={next} headingRef={headingRef} onMore={restart} />
          )}
        </div>
        <WorldMap
          phase={phase}
          states={states}
          aim={aim}
          player={target}
          captures={captures}
          catalog={catalog}
          dropping={dropping}
          inside={insideOpen}
          onOpen={(zone) => open({ title: zone.name, groups: zone.groups, zone })}
        />
      </section>
      {phase === 'start' && <HowTo />}
      {(phase === 'reading' || phase === 'review') && (
        <div className="imp-below">
          <CaptureList
            captures={captures}
            catalog={catalog}
            disabled={saving}
            moreRef={moreRef}
            onMore={choosing}
            onRestart={restart}
            onRemove={remove}
            onRetry={store.retry}
            onAccept={(id) => {
              store.accept(id)
              moreRef.current?.focus()
            }}
          />
          {result && view && (
            <ImportResult
              result={result}
              view={view}
              catalog={catalog}
              reading={pending > 0}
              disabled={saving}
              onChoose={choose}
              onOpen={({ category, name }) =>
                open({
                  title: name ?? s.result.otherGroup,
                  groups: [category],
                  zone: zoneOf(category) ?? null,
                })
              }
            />
          )}
        </div>
      )}
      {result && !saved && (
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
      <ZoneDialog
        open={insideOpen}
        title={inside?.title ?? ''}
        groups={view && inside ? groupsOf(view, inside.groups) : []}
        onChoose={choose}
        onClose={() => setInsideOpen(false)}
      />
      <Dialog open={picking} onClose={() => setPicking(false)} titleId="imp-pick-h">
        {picking && (
          <div className="dlg__in mb-dialog__in">
            <CharacterPick
              characters={characters}
              selected={target.id}
              legendId="imp-pick-h"
              onPick={(id) => {
                setPicked(id)
                setError('')
              }}
            />
            <div className="mb-dialog__act">
              <button
                type="button"
                className="mb-btn mb-btn--primary"
                onClick={() => setPicking(false)}
              >
                {s.character.ready}
              </button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  )
}

export default Importer

function errorText(status: Exclude<SaveResult['status'], 'ok'>, name: string): string {
  if (status === 'session') return s.save.session
  if (status === 'read-only') return s.save.readOnly(name)
  if (status === 'full') return s.save.full(name)
  return s.save.failed
}
