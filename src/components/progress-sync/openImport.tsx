// Abre el diálogo de importar en la página (PROG-6) y lo lleva de elegir a subir y a terminar.
// Lo pide `src/lib/progress-sync/start.ts` con import() solo cuando hay algo que ofrecer, así que
// ni el diálogo ni su CSS viajan a nadie más. No monta una raíz propia: `react-dom/client` en un
// trozo diferido parte en dos el trozo de React de todas las páginas (unos 400 B gzip más, y las
// guías van al borde de los 155 KB), así que lo pinta quien lo pidió con `show`.
import type { ReactNode } from 'react'

import { showToast } from '@/components/ui/toast'
import { DIALOG_EXIT_MS } from '@/components/ui/wire-dialog'
import { track } from '@/lib/analytics/track'
import { posterPct, type PosterProgressModel } from '@/lib/checklists/poster-progress'
import {
  readCharacters,
  writeCharacters,
  type Character,
} from '@/lib/checklists/progress/character'
import { sharedUntil } from '@/lib/checklists/progress/shared-until'
import type { Progress } from '@/lib/checklists/progress/store'
import { startImport } from '@/lib/progress-sync/imports'
import { markImportOffered } from '@/lib/progress-sync/offer'
import { readQueue, writeState, type SyncStorage } from '@/lib/progress-sync/queue'
import {
  beginImport,
  finishImport,
  groupRows,
  loadModels,
  selectedEntries,
  type Findings,
  type ImportResult,
} from '@/lib/progress-sync/import'
import { createPageSync, localCapturedAt, type Sync } from '@/lib/progress-sync/sync'

import { ImportDialog, type ImportPhase } from './ImportDialog'
import { importStrings as s } from './import-strings'

export interface OpenImportOptions {
  storage: SyncStorage
  profile?: { id: string; name: string }
  /** Los personajes de la cuenta (/api/me): los que guardan pueden recibir lo importado (UX-02). */
  characters?: Character[]
  findings: Findings
  /** El sincronizador en marcha cuando se resuelve: lo guarda quien arrancó todo. */
  onSync: (sync: Sync) => void
  /** Pinta lo que se le pasa en la página (null lo quita). */
  show: (node: ReactNode) => void
}

export async function openImport({
  storage,
  profile,
  characters,
  findings,
  onSync,
  show,
}: OpenImportOptions) {
  const until = sharedUntil()
  const pctOf = (progress: Progress, model: PosterProgressModel) =>
    posterPct(progress, model, until)
  const rows = groupRows(findings.progress, findings.entries, await loadModels(), pctOf, {
    all: s.all,
    other: s.other,
  })
  // UX-02: el miembro elige a qué personaje va, entre los que guardan; marcado, el principal.
  const writable = (characters ?? [])
    .filter((character) => !character.readOnly)
    .map(({ id, name }) => ({ id, name }))
  let targets = writable.length > 0 ? writable : profile ? [profile] : []
  const initialOf = () => targets.find((target) => target.id === profile?.id)?.id ?? targets[0]?.id
  let initial = initialOf()
  let notice: string | undefined
  // Reintentar repite lo que falló: empezar la importación o subirla.
  let retry: () => void = () => undefined

  let sync: Sync | undefined
  const syncOf = () => {
    sync ??= createPageSync(storage)
    return sync
  }

  let total = 0
  let chosen = 0
  let ticker: ReturnType<typeof setInterval> | undefined
  let phase: ImportPhase = 'choose'
  const render = (next: ImportPhase, ratio = 0, open = true) => {
    phase = next
    show(
      <ImportDialog
        open={open}
        rows={rows}
        legacy={findings.legacy.length > 0}
        profileName={targets.find((target) => target.id === initial)?.name ?? profile?.name ?? ''}
        targets={targets}
        {...(initial && { target: initial })}
        {...(notice && { notice })}
        phase={phase}
        ratio={ratio}
        onConfirm={(ids, target) => void confirm(ids, target)}
        onSkip={skip}
        onRetry={() => retry()}
        onFinish={close}
      />,
    )
  }
  /** Lo cierra y lo quita de la página cuando ha terminado de salir. */
  function close() {
    render(phase, 1, false)
    setTimeout(() => show(null), DIALOG_EXIT_MS)
  }

  async function upload() {
    const target = syncOf()
    render('uploading', 0)
    // El avance sale de lo que falta en la cola: lo que el servidor ya confirmó ha salido de ella.
    ticker = setInterval(
      () => render('uploading', total === 0 ? 0 : 1 - readQueue(storage).length / total),
      400,
    )
    const result: ImportResult = await finishImport(storage, target)
    clearInterval(ticker)
    if (result === 'ok') track('import_done', { rows: chosen })
    render(result === 'ok' ? 'done' : result === 'session' ? 'session' : 'failed', 1)
    onSync(target)
  }

  // Contestar, de una forma o de otra, gasta la oferta de la cuenta (UX-01). Una vez por diálogo.
  let answered = false
  const answer = () => {
    if (answered) return
    answered = true
    markImportOffered()
  }

  // Un segundo clic antes de que el diálogo pase a «subiendo» no empieza otra importación.
  let confirming = false
  async function confirm(ids: string[], target = initial) {
    if (confirming) return
    confirming = true
    const entries = selectedEntries(rows, ids)
    total = entries.length
    chosen = ids.length
    const leftOut = rows.some((row) => !ids.includes(row.id))
    render('uploading', 0)
    // Primero la importación (UX-02): sin ella no se sube nada, para que siempre se pueda deshacer.
    const started = await startImport((input, init) => fetch(input, init), target)
    // Sin Premium desde que se abrió el diálogo: ese personaje ya no guarda; se elige otro.
    if (started.status === 'read-only' && targets.length > 1) {
      confirming = false
      notice = s.readOnly(targets.find((one) => one.id === target)?.name ?? '')
      targets = targets.filter((one) => one.id !== target)
      initial = initialOf()
      render('choose')
      return
    }
    // El último que queda tampoco guarda: no hay a dónde llevarlo. La oferta sigue en pie.
    if (started.status === 'read-only') {
      confirming = false
      notice = s.readOnlyLast(targets.find((one) => one.id === target)?.name ?? '')
      render('read-only')
      return
    }
    if (started.status !== 'ok') {
      confirming = false
      retry = () => void confirm(ids, target)
      render(started.status === 'session' ? 'session' : 'failed', 0)
      return
    }
    const { id, profile: receiver } = started
    const begin = () => {
      // Con el navegador lleno lo elegido no se puede apuntar: no se sube nada a medias.
      if (!beginImport(storage, receiver, entries, syncOf(), leftOut, id)) {
        retry = begin
        render('full', 0)
        return
      }
      // La oferta se gasta cuando lo elegido ya está apuntado: si la importación no empieza y se
      // cierra la pestaña, el diálogo vuelve al entrar.
      answer()
      pickCharacter(receiver)
      retry = () => void upload()
      void upload()
    }
    begin()
  }

  /** El personaje que recibió lo importado pasa a ser el de este navegador en las islas. */
  function pickCharacter(id: string) {
    const known = readCharacters(storage)
    if (known && known.active !== id && known.list.some((character) => character.id === id)) {
      writeCharacters(storage, { ...known, active: id })
    }
  }

  function skip() {
    // «No importar»: no se sube ni se toca nada de este navegador; desde ahora, lo que se marque sí.
    const capturedAt = localCapturedAt(storage)
    const written = writeState(storage, {
      v: 1,
      ...(profile && { profile: profile.id }),
      ...(capturedAt && { capturedAt }),
      declined: true,
      // Con algo que ofrecer, lo de este navegador queda fuera: cerrar sesión preguntará.
      ...(rows.length > 0 && { leftOut: true as const }),
    })
    // Sin poder apuntarlo, sincronizar subiría lo que se dejó fuera: se preguntará otra vez.
    if (!written) return close()
    answer()
    const target = syncOf()
    target.start()
    onSync(target)
    // El diálogo se va y queda el aviso unos segundos.
    close()
    showToast(s.declined)
  }

  track('import_offered', { rows: rows.length })
  render('choose')
}
