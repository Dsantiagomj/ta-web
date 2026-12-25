// La forma de lo que devuelven /api/comentarios y /api/comentarios/miembro. Es la de `PublicComment` de
// src/lib/comments/store.ts, repetida a propósito: la guía es ISR y tests/unit/member-viewer-isr.test.ts
// vigila el grafo de imports, que también cuenta los de tipos; store.ts llega a `viewer`.
// tests/unit/comments-island-logic.test.ts comprueba que ambas formas siguen siendo iguales.
export type CommentAuthor = { name: string; head: string | null }

export type PublicComment = {
  id: string
  author: CommentAuthor
  body: string
  createdAt: string
  editedAt: string | null
  mine: boolean
  editable: boolean
  reported: boolean
}

/**
 * Quien lee el hilo: sin sesión, o con ella y con permiso o no para escribir. `author` es `null` si
 * aún no tiene personaje: antes de comentar lo crea.
 */
export type CommentViewer =
  { signedIn: false } | { signedIn: true; canWrite: boolean; author: CommentAuthor | null }

/** `i` es el sitio del comentario en su tanda: escalona la entrada, hasta seis. */
export type CommentEntry = { c: PublicComment; i: number }
