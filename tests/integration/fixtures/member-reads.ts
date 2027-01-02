import { overLimit, SHARED_READS } from '@/lib/members/rate-limit'

/** Gasta las lecturas de un miembro en la ventana que empieza en `now`. Se cuentan en memoria. */
export async function spendReads(memberId: string, now: number): Promise<void> {
  for (let n = 0; n < SHARED_READS.max; n += 1) {
    await overLimit(undefined as never, memberId, SHARED_READS, now)
  }
}
