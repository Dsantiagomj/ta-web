// La forma de unos textos legales que publica una migración (./publish.ts).

/** Un párrafo que cambia: su texto entero antes, y el trozo que se sustituye dentro de él. */
export interface ParagraphChange {
  /** El encabezado bajo el que está. */
  section: string
  before: string
  find: string
  replace: string
}

/** Una tabla que cambia: la única de su apartado. */
export interface TableChange {
  /** El encabezado bajo el que está. */
  section: string
  /** La huella de la tabla publicada (tableHash en ./plan.ts): si no coincide, no se toca. */
  before: string
  /** La tabla nueva entera; la primera fila son los encabezados. */
  after: readonly (readonly string[])[]
}

/** Unos párrafos nuevos, delante de un encabezado y justo detrás del párrafo publicado que se dice. */
export interface Insertion {
  after: string
  before: string
  /** El título (h3) del apartado, si lo abren. */
  heading?: string
  /** Cada párrafo, por trozos: normales o en negrita. */
  paragraphs: readonly (readonly (string | { bold: string })[])[]
}

export interface LegalPage {
  slug: string
  tables: readonly TableChange[]
  paragraphs: readonly ParagraphChange[]
  insertions?: readonly Insertion[]
}

export interface LegalTexts {
  /** La fecha que llevan las páginas publicadas; sin ella vale la que tengan, si otros textos las
      cambian antes en el mismo release. */
  publishedDate?: string
  pages: readonly LegalPage[]
}
