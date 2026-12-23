// Lo que enseña la página del tablero va en su dirección, para volver a ello, compartirlo entre
// pestañas y llegar desde un paso. El servidor, qué se busca y el texto no: son de cada visita.

export type BoardView = {
  /** «Los míos» en vez de todos. */
  mine: boolean
  /** El sitio del que se viene, `step:<stepId>` o `guide:<slug>`: solo sus anuncios. */
  para: string
  /** El anuncio abierto. */
  post: string
  /** El formulario de publicar. */
  form: boolean
}

export const BOARD_PATH = '/tablero'

// El id va en la ruta de una petición: nada que la lleve a otro sitio.
const POST_ID = /^[\w-]{1,64}$/
const PLACE = /^(?:step|guide):[\w-]{1,200}$/

export function viewOf(params: Pick<URLSearchParams, 'get'>): BoardView {
  const mine = params.get('ver') === 'mios'
  const para = params.get('para') ?? ''
  const post = params.get('anuncio') ?? ''
  const form = params.get('publicar') === '1'
  return {
    mine,
    para: !mine && PLACE.test(para) ? para : '',
    post: !form && POST_ID.test(post) ? post : '',
    form,
  }
}

export function boardHref({ mine, para, post, form }: Partial<BoardView>): string {
  const params = new URLSearchParams({
    ...(mine ? { ver: 'mios' } : para && { para }),
    ...(form ? { publicar: '1' } : post && { anuncio: post }),
  })
  return params.size > 0 ? `${BOARD_PATH}?${params}` : BOARD_PATH
}
