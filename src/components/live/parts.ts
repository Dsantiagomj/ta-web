// Lo que se pone al día en la página: el tablero y los intercambios, en un solo trozo. Por separado,
// quien tiene los dos bajaría dos veces el código del canal.
import { startBoardLive } from '@/components/board/live'
import { startTradesLive } from '@/components/trades/live'
import type { Me } from '@/lib/site/me'

type Parts = Partial<Pick<Extract<Me, { signedIn: true }>, 'board' | 'trades'>>

/** Empieza con lo que el servidor avisa en vivo; devuelve cómo dejarlo. */
export function startLiveParts({ board, trades }: Parts): () => void {
  const stops = [board?.live && startBoardLive(board), trades?.live && startTradesLive(trades)]
  return () => stops.forEach((stop) => stop && stop())
}
