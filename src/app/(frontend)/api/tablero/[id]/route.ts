// /api/tablero/[id] (C1): GET, un anuncio y, para su gente, la conversación; PATCH y DELETE, su
// autor lo cambia o lo borra (`src/lib/board/http.ts`).
import { handleBoardChange, handleBoardDelete, handleBoardPost } from '@/lib/board/http'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }

export const GET = async (request: Request, { params }: Context): Promise<Response> =>
  handleBoardPost(request, (await params).id)
export const PATCH = async (request: Request, { params }: Context): Promise<Response> =>
  handleBoardChange(request, (await params).id)
export const DELETE = async (request: Request, { params }: Context): Promise<Response> =>
  handleBoardDelete(request, (await params).id)
