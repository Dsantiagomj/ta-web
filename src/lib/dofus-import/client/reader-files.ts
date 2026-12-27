/** Los archivos del lector de texto, en public/. La carpeta lleva la versión de tesseract.js. */
export const READER_PATH = '/lector/7.0.0'

export const READER_FILES = {
  worker: 'worker.min.js',
  core: 'tesseract-core-simd-lstm.wasm.js',
  model: 'spa.traineddata.gz',
} as const
