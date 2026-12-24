import type { TradeEnv } from './env'
import { errorText } from './logic'
import { sendProgress } from './progress'
import { tradeStrings as s } from './strings'
import type { OwnList } from './types'
import { saveList } from './use-list'

/** Ofrece las repetidas o deja de ofrecerlas, y lo dice; `null` si no se pudo. */
export async function publishList(env: TradeEnv, listed: boolean): Promise<OwnList | null> {
  const { character, say, changed } = env
  // Lo que se acaba de contar en la lista del Ocre también se ofrece.
  if (listed) await sendProgress()
  const { status, data } = await saveList(character.id, { listed })
  if (status !== 200 || !data) {
    say(errorText(status, data?.error))
    return null
  }
  say(listed ? s.souls.done.on(character.server ?? '') : s.souls.done.off)
  changed()
  return data
}
