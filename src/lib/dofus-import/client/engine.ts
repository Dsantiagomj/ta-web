// El lector en el navegador: Tesseract con el modelo en español, servido desde public/lector. La
// imagen no sale de aquí. Lo que entiende de cada línea está en ../read.ts.
import { createWorker, OEM, PSM, type Worker as TextReader } from 'tesseract.js'

import type { Catalog } from '../catalog'
import { scaleFor } from '../prepare'
import { readLines, type Box, type Crop, type Line, type PixelAt } from '../read'

import type { Reader } from './captures'
import type { PrepareRequest } from './prepare.worker'
import { READER_FILES, READER_PATH } from './reader-files'

type Size = [width: number, height: number]

async function createTextReader(): Promise<TextReader> {
  // Direcciones completas: el worker carga las suyas con importScripts.
  const base = new URL(READER_PATH, window.location.href).href
  const reader = await createWorker('spa', OEM.LSTM_ONLY, {
    workerPath: `${base}/${READER_FILES.worker}`,
    corePath: `${base}/${READER_FILES.core}`,
    langPath: base,
    // Desde un blob: la Content-Security-Policy del sitio no lo deja.
    workerBlobURL: false,
    // Nada en IndexedDB: el modelo ya queda en la caché del navegador.
    cacheMethod: 'none',
    // Sin esto, un fallo sale además como error de la página: ya rechaza la promesa.
    errorHandler: () => undefined,
  })
  await reader.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT })
  return reader
}

/** El worker que prepara los píxeles, con una promesa por captura. */
function createPreparer() {
  const worker = new Worker(new URL('./prepare.worker.ts', import.meta.url), { type: 'module' })
  const waiting = new Map<number, { done: (pixels: ArrayBuffer) => void; fail: () => void }>()
  let turn = 0
  worker.onmessage = ({ data }: MessageEvent<{ turn: number; pixels: ArrayBuffer }>) => {
    waiting.get(data.turn)?.done(data.pixels)
    waiting.delete(data.turn)
  }
  worker.onerror = () => {
    for (const { fail } of waiting.values()) fail()
    waiting.clear()
  }
  return {
    prepare: (pixels: ArrayBuffer, from: Size, to: Size) =>
      new Promise<ArrayBuffer>((resolve, reject) => {
        const request: PrepareRequest = { turn: ++turn, pixels, from, to }
        const fail = () => reject(new Error('No se pudo preparar la captura'))
        waiting.set(request.turn, { done: resolve, fail })
        worker.postMessage(request, [pixels])
      }),
    close: () => worker.terminate(),
  }
}

function canvasOf(width: number, height: number) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height })
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('El navegador no dio un canvas')
  return { canvas, context }
}

/** Una fila de la captura con algo de aire, para que el jugador la lea él. */
function cropOf(from: HTMLCanvasElement, box: Box): Crop {
  const margin = (box.y1 - box.y0) * 0.35
  const x = Math.max(0, box.x0 - margin)
  const y = Math.max(0, box.y0 - margin)
  const width = Math.round(Math.min(from.width - x, box.x1 - x + margin))
  const height = Math.round(Math.min(from.height - y, box.y1 - y + margin))
  const { canvas, context } = canvasOf(width, height)
  context.drawImage(from, x, y, width, height, 0, 0, width, height)
  return { src: canvas.toDataURL('image/webp', 0.8), width, height }
}

export async function createReader(catalog: Catalog): Promise<Reader> {
  const preparer = createPreparer()
  const texts = new Map<number, Promise<TextReader>>()
  const textReader = (slot: number) => {
    const ready = texts.get(slot)
    if (ready) return ready
    const loading = createTextReader().catch((error: unknown) => {
      // El siguiente intento lo vuelve a pedir.
      texts.delete(slot)
      throw error
    })
    texts.set(slot, loading)
    return loading
  }
  try {
    // El primero ya: si no carga, se sabe antes de leer nada.
    await textReader(0)
  } catch (error) {
    preparer.close()
    throw error
  }

  return {
    // Dos como mucho: cada lector ocupa un núcleo y unos 100 MB.
    readers: (navigator.hardwareConcurrency ?? 2) >= 6 ? 2 : 1,

    async read(file, slot) {
      // Los colores deciden la pestaña y los logros: el perfil de color de la pantalla no los toca.
      const image = await createImageBitmap(file, { colorSpaceConversion: 'none' })
      const { width, height } = image
      const original = canvasOf(width, height)
      original.context.drawImage(image, 0, 0)
      image.close()
      const { data } = original.context.getImageData(0, 0, width, height)

      const scale = scaleFor(width, height)
      const size: Size = [Math.round(width * scale), Math.round(height * scale)]
      const ready = await preparer.prepare(data.slice().buffer, [width, height], size)
      const larger = canvasOf(...size)
      larger.context.putImageData(new ImageData(new Uint8ClampedArray(ready), ...size), 0, 0)

      const reader = await textReader(slot)
      const { data: page } = await reader.recognize(
        larger.canvas,
        {},
        { blocks: true, text: false },
      )
      const wordOf = ({ text, bbox }: { text: string; bbox: Box }) => ({
        text: text.trim(),
        x0: bbox.x0 / scale,
        y0: bbox.y0 / scale,
        x1: bbox.x1 / scale,
        y1: bbox.y1 / scale,
      })
      const lines = (page.blocks ?? []).flatMap((block) =>
        block.paragraphs.flatMap((paragraph) =>
          paragraph.lines.map((line): Line => ({ ...wordOf(line), words: line.words.map(wordOf) })),
        ),
      )
      const clamp = (value: number, max: number) => Math.min(max - 1, Math.max(0, value))
      const pixelAt: PixelAt = (x, y) => {
        const p = (clamp(y, height) * width + clamp(x, width)) * 4
        return [data[p]!, data[p + 1]!, data[p + 2]!]
      }
      const read = readLines(lines, pixelAt, width, catalog)
      if (read.kind === 'quests')
        for (const row of read.rows) if (!row.sure) row.crop = cropOf(original.canvas, row.box)
      return read
    },

    close() {
      preparer.close()
      // El que no llegó a cargar no hay que cerrarlo.
      for (const text of texts.values())
        text.then((reader) => reader.terminate()).catch(() => undefined)
    },
  }
}
