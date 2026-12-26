// Los ajustes de las checklists (DESIGN.md, Checklist settings): los mismos para todas. Se guardan en
// el navegador, sin cuenta, y se van al cerrar sesión, con lo demás (account-traces.ts).
import { CHECKLIST_SETTINGS_KEY } from '@/lib/browser-storage/keys'
import { jsonText, localStore, readText, writeText } from '@/lib/browser-storage/storage'

export const SETTING_VALUES = {
  /** Al abrirla: el primer paso pendiente, o el 1. */
  open: ['next', 'first'],
  /** Al completar un paso: abrir el siguiente, o quedarse. */
  after: ['next', 'stay'],
  /** Los pasos hechos en la lista: lo mismo que «Todos» y «Pendientes». */
  done: ['show', 'hide'],
  /** Cada paso de la lista: con su zona y lo que cierra, o solo número y nombre. */
  list: ['full', 'compact'],
  /** Dentro del paso (step-settings.ts): lo que ya tienes de «Necesitarás». */
  owned: ['show', 'hide'],
  /** Las misiones hechas: enteras, o solo su nombre y su ✓. */
  quests: ['full', 'fold'],
  optional: ['show', 'hide'],
  /** Las almas del Dofus Ocre; sin ellas, sus jefes salen en «Jefes». */
  souls: ['show', 'hide'],
  size: ['1', '2', '3'],
  /** «Ocultar las que tengo» del Ocre: se escoge en su lista (souls-ui.ts), no en el panel. */
  ocre: ['show', 'hide'],
} as const

export type SettingName = keyof typeof SETTING_VALUES
export type ChecklistSettings = { [K in SettingName]: (typeof SETTING_VALUES)[K][number] }

export const DEFAULT_SETTINGS: ChecklistSettings = {
  open: 'next',
  after: 'next',
  done: 'show',
  list: 'full',
  owned: 'show',
  quests: 'full',
  optional: 'show',
  souls: 'show',
  size: '2',
  ocre: 'show',
}
const NAMES = Object.keys(SETTING_VALUES) as SettingName[]

const savedValues = jsonText((raw) => (raw ?? {}) as Partial<Record<SettingName, unknown>>)

/** Lo guardado, valor a valor: lo que no se reconoce vuelve al de fábrica. */
function parse(text: string | null): ChecklistSettings {
  const saved = savedValues(text)
  const known = (name: SettingName) =>
    (SETTING_VALUES[name] as readonly unknown[]).includes(saved[name])
  return Object.fromEntries(
    NAMES.map((name) => [name, known(name) ? saved[name] : DEFAULT_SETTINGS[name]]),
  ) as ChecklistSettings
}

/** Lo escogido que el navegador no dejó guardar: vale mientras la página esté abierta. */
let unsaved: string | null = null

export const checklistSettings = (): ChecklistSettings =>
  parse(unsaved ?? readText(localStore(), CHECKLIST_SETTINGS_KEY) ?? null)

type Listener = (changed: SettingName[]) => void
const listeners = new Set<Listener>()
/** Lo último que supieron los que escuchan: de ahí sale qué cambió. */
let told = DEFAULT_SETTINGS

function tell() {
  const now = checklistSettings()
  const changed = NAMES.filter((name) => now[name] !== told[name])
  told = now
  if (changed.length) for (const listener of [...listeners]) listener(changed)
}

function onStorage({ key }: StorageEvent) {
  // `null`: se borró todo.
  if (key !== null && key !== CHECKLIST_SETTINGS_KEY) return
  unsaved = null
  tell()
}

export function setSettings(change: Partial<ChecklistSettings>): void {
  const text = JSON.stringify({ ...checklistSettings(), ...change })
  unsaved = writeText(localStore(), CHECKLIST_SETTINGS_KEY, text) === 'ok' ? null : text
  tell()
}

/** Avisa de cada cambio, también de los de otra pestaña. */
export function onSettingsChange(listener: Listener): () => void {
  if (listeners.size === 0) {
    told = checklistSettings()
    window.addEventListener('storage', onStorage)
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('storage', onStorage)
  }
}
