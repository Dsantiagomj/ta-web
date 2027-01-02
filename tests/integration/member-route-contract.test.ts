import { randomUUID } from 'node:crypto'

import { eq, inArray, like } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  handleBoardChange,
  handleBoardDelete,
  handleBoardList,
  handleBoardMessage,
  handleBoardMine,
  handleBoardMute,
  handleBoardMutes,
  handleBoardNews,
  handleBoardPost,
  handleBoardPublish,
  handleBoardReport,
  handleBoardSeen,
  handleBoardSummary,
  handleBoardTargets,
  handleBoardUnmute,
} from '@/lib/board/http'
import {
  guidePublishedInPayload,
  handleCommentDelete,
  handleCommentPatch,
  handleCommentReport,
  handleCommentsGet,
  handleCommentsPost,
  handleMemberCommentsGet,
} from '@/lib/comments/http'
import {
  handleChallenge,
  handleChallengeAnswer,
  handleLadder,
  handleMemberLadder,
} from '@/lib/games/http'
import {
  handleCodePost,
  handleDeletePost,
  handleExportPost,
  rateKeysOf,
} from '@/lib/members/account-http'
import { handleAdventuresGet } from '@/lib/members/adventures'
import { AVATAR_MAX_BYTES } from '@/lib/members/avatar'
import { handleAvatarDelete, handleAvatarGet, handleAvatarPost } from '@/lib/members/avatar-http'
import { MemberGoneError } from '@/lib/members/gone'
import {
  handleGroupDelete,
  handleGroupInvite,
  handleGroupJoin,
  handleGroupMemberDelete,
  handleGroupsCreate,
  handleGroupsGet,
  readChecklistInfo,
} from '@/lib/members/groups-http'
import { clearMemoryLimits } from '@/lib/members/memory-limit'
import { handleNotesGet, handleNotesPut } from '@/lib/members/notes-http'
import { handleProfilePatch, handleProfilePost } from '@/lib/members/profiles-http'
import {
  handleImportOfferPost,
  handleImportsGet,
  handleImportsPost,
  handleImportUndoPost,
  handleProgressGet,
  handleProgressPost,
} from '@/lib/members/progress-http'
import {
  member,
  memberCommentBlock,
  memberEntitlement,
  memberProfile,
  memberRateLimit,
} from '@/lib/members/schema'
import { handleTeamChecklistsGet } from '@/lib/members/team-checklists'
import { handleTeamGet } from '@/lib/members/team-http'
import { handlePlannerGet } from '@/lib/planner/http'
import { handleRegionsGet } from '@/lib/checklists/regions-http'
import {
  handleSavedGuideDelete,
  handleSavedGuidePut,
  handleSavedGuideSeen,
  handleSavedGuidesGet,
} from '@/lib/saved-guides/http'
import {
  handleCounterOffer,
  handleMyTrades,
  handleOffer,
  handleTrade,
  handleTradeList,
  handleTradeListChange,
  handleTradeMessage,
  handleTradeNews,
  handleTradePeople,
  handleTradePerson,
  handleTradeReport,
  handleTradeSeen,
  handleTradeState,
  handleTradeSummary,
} from '@/lib/trades/http'

import { spendReads } from './fixtures/member-reads'
import { startPayload } from './payload'

const { captureException } = vi.hoisted(() => ({ captureException: vi.fn() }))
vi.mock('@sentry/nextjs', async (original) => ({
  ...(await original<typeof import('@sentry/nextjs')>()),
  captureException,
}))

// SA-40: lo que contesta cada ruta de miembros cuando algo falla antes de atender, y en qué orden
// lo mira. Cada petición lleva a la vez todos los defectos de la lista; la respuesta es la del
// primero, y al quitarlo, la del siguiente. Código, cuerpo y cabeceras, enteros.
const ORIGIN = 'http://localhost:3000'
const ENV = {
  MEMBERS_ENABLED: '1',
  BETTER_AUTH_SECRET: 'secreto-de-pruebas-de-integracion-de-miembros-0123456789',
  BETTER_AUTH_URL: ORIGIN,
}
const NOW = 1_800_000_000_000
const NO_STORE = 'private, no-store'
const GUIDE = 7
/** Una mazmorra que se puede buscar, y dos almas que se pueden cambiar. */
const DUNGEON = '1500000000'
const SOULS = [101, 102]
/** El personaje de otra persona, que no ofrece nada. */
const STRANGER = randomUUID()
const MISSING = '00000000-0000-4000-8000-000000000000'

/** Lo que puede ir mal: del entorno, de la petición o de quien la hace. */
type Defect =
  | 'off'
  /** Las cuentas encendidas, pero no el tablero ni los intercambios. */
  | 'switch'
  | 'origin'
  | 'session'
  | 'limit'
  | 'free'
  /** El panel bloqueó la cuenta. */
  | 'blocked'
  /** Su personaje no dice en qué servidor juega. */
  | 'server'
  | 'query'
  | 'id'
  | 'type'
  | BodyDefect
type BodyDefect = 'size' | 'json' | 'shape' | 'keys' | 'field'
const BODY_DEFECTS: readonly string[] = ['size', 'json', 'shape', 'keys', 'field']

type Step = [defect: Defect, status: number, error?: string]
type Handler = (request: Request, id: string, deps: never) => Promise<Response>

type Route = {
  name: string
  handler: Handler
  method?: string
  /** La clave del contador del miembro que mira esta ruta, sin su id. */
  limit?: { key: string; max: number; windowMs: number; inMemory?: true }
  /** Los demás contadores que gasta la misma petición. */
  others?: string[]
  steps: Step[]
  /** Lo que contesta sin ningún defecto. */
  clean: [status: number, error?: string]
  /** Un cuerpo sin defectos, y lo que se le añade o cambia para el defecto `field`. */
  body?: Record<string, unknown>
  field?: Record<string, unknown>
  /** El tope del cuerpo en bytes; el defecto `size` manda uno más. */
  maxBytes?: number
  query?: [good: string, bad: string]
  /** Quien la pide tiene un personaje. */
  character?: true
  cache?: string
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const PROGRESS = { key: 'progress', max: 120, windowMs: MINUTE }
/** Lo que se lee se cuenta en la memoria del proceso, sin fila en la base. */
const READ = { key: 'member-reads', max: 120, windowMs: MINUTE, inMemory: true } as const
const SAVED = { key: 'saved-guides', max: 60, windowMs: MINUTE }
const EDITS = { key: 'comment-edits', max: 30, windowMs: MINUTE }
const BOARD_EDITS = { key: 'board-edits', max: 60, windowMs: MINUTE }
const TRADE_EDITS = { key: 'trade-edits', max: 60, windowMs: MINUTE }
const TRADE_READS = { key: 'trade-reads', max: 240, windowMs: MINUTE }
const TRADE_SEARCHES = { key: 'trade-searches', max: 60, windowMs: MINUTE }
const GAMES = { key: 'games', max: 120, windowMs: MINUTE }
const AVATAR = { key: 'avatar', max: 10, windowMs: 10 * MINUTE }

const OFF: Step = ['off', 404]
const ORIGIN_403: Step = ['origin', 403]
const SESSION: Step = ['session', 401]
const LIMIT: Step = ['limit', 429, 'rate_limited']
const WRITE: Step[] = [OFF, ORIGIN_403, SESSION, LIMIT]
const JSON_BODY: Step[] = [
  ['type', 415],
  ['size', 413, 'too_large'],
  ['json', 400, 'invalid_json'],
  ['shape', 400, 'invalid_body'],
]
const STRICT_BODY: Step[] = [...JSON_BODY, ['keys', 400, 'invalid_body']]
const GROUP_BODY: Step[] = [
  ['type', 415],
  ['size', 413, 'too_large'],
  ['json', 400, 'bad_request'],
  ['shape', 400, 'bad_request'],
  ['keys', 400, 'bad_request'],
]

const SWITCH: Step = ['switch', 404]
const READS: Step[] = [OFF, SWITCH, SESSION]
const WRITES: Step[] = [OFF, SWITCH, ORIGIN_403, SESSION]
const BLOCKED: Step = ['blocked', 403, 'blocked']
const SERVER: Step = ['server', 409, 'server_required']
const BAD_QUERY: Step = ['query', 400, 'bad_request']
const NOT_FOUND: [number, string] = [404, 'not_found']
/** El cuerpo de una escritura del tablero o de los intercambios, y después el contador. */
const TALK_BODY: Step[] = [...STRICT_BODY, ['field', 400, 'bad_request'], LIMIT]
const SIDES = {
  gives: [{ monsterId: SOULS[0], quantity: 1 }],
  gets: [{ monsterId: SOULS[1], quantity: 1 }],
}

const KB = 1024
const route =
  (handler: (request: Request, deps: never) => Promise<Response>): Handler =>
  (request, _id, deps) =>
    handler(request, deps)

const ROUTES: Route[] = [
  {
    name: 'GET /api/progress',
    handler: route(handleProgressGet),
    limit: READ,
    query: ['', '?since=ayer'],
    steps: [OFF, ['query', 400, 'invalid_since'], SESSION, LIMIT],
    clean: [200],
  },
  {
    name: 'POST /api/progress',
    handler: route(handleProgressPost),
    method: 'POST',
    limit: PROGRESS,
    body: { entries: [] },
    field: { profile: 'x' },
    maxBytes: 64 * KB,
    steps: [...WRITE, ...JSON_BODY, ['field', 400, 'invalid_profile']],
    clean: [200],
  },
  {
    name: 'POST /api/progress/import-offer',
    handler: route(handleImportOfferPost),
    method: 'POST',
    limit: PROGRESS,
    steps: WRITE,
    clean: [204],
  },
  {
    name: 'POST /api/progress/imports',
    handler: route(handleImportsPost),
    method: 'POST',
    limit: PROGRESS,
    body: {},
    field: { profile: 'x' },
    maxBytes: 64 * KB,
    steps: [...WRITE, ...JSON_BODY.slice(1), ['field', 400, 'invalid_profile']],
    clean: [201],
  },
  {
    name: 'GET /api/progress/imports',
    handler: route(handleImportsGet),
    limit: READ,
    steps: [OFF, SESSION, LIMIT],
    clean: [200],
  },
  {
    name: 'POST /api/progress/imports/:id/undo',
    handler: handleImportUndoPost as Handler,
    method: 'POST',
    limit: PROGRESS,
    steps: [...WRITE, ['id', 404]],
    clean: [404],
  },
  {
    name: 'POST /api/personajes',
    handler: route(handleProfilePost),
    method: 'POST',
    limit: PROGRESS,
    body: { name: 'Ana' },
    field: { name: '' },
    maxBytes: KB,
    steps: [...WRITE, ...STRICT_BODY, ['field', 400, 'invalid_name']],
    clean: [201],
  },
  {
    name: 'PATCH /api/personajes/:id',
    handler: handleProfilePatch as Handler,
    method: 'PATCH',
    limit: PROGRESS,
    body: { name: 'Ana' },
    field: { gender: 'x' },
    maxBytes: KB,
    steps: [...WRITE, ['id', 404], ...STRICT_BODY, ['field', 400, 'invalid_gender']],
    clean: [404],
  },
  {
    name: 'GET /api/cuenta/avatar',
    handler: route(handleAvatarGet),
    steps: [OFF, SESSION],
    clean: [404],
  },
  {
    name: 'POST /api/cuenta/avatar',
    handler: route(handleAvatarPost),
    method: 'POST',
    limit: AVATAR,
    body: {},
    maxBytes: AVATAR_MAX_BYTES,
    steps: [...WRITE, ['type', 415, 'unsupported_type'], ['size', 413, 'too_large']],
    clean: [400, 'invalid_image'],
  },
  {
    name: 'DELETE /api/cuenta/avatar',
    handler: route(handleAvatarDelete),
    method: 'DELETE',
    limit: AVATAR,
    steps: WRITE,
    clean: [204],
  },
  {
    name: 'POST /api/cuenta/codigo',
    handler: route(handleCodePost),
    method: 'POST',
    limit: { key: 'account-code-send', max: 3, windowMs: 10 * MINUTE },
    others: ['account-code-send-day'],
    body: { action: 'otra' },
    maxBytes: 4 * KB,
    steps: [...WRITE, ...JSON_BODY],
    clean: [400, 'invalid_body'],
  },
  {
    name: 'POST /api/cuenta/exportar',
    handler: route(handleExportPost),
    method: 'POST',
    limit: { key: 'account-export', max: 5, windowMs: MINUTE },
    body: {},
    maxBytes: 4 * KB,
    steps: [...WRITE, ...JSON_BODY],
    clean: [400, 'invalid_body'],
  },
  {
    name: 'POST /api/cuenta/borrar',
    handler: route(handleDeletePost),
    method: 'POST',
    limit: { key: 'account-delete', max: 5, windowMs: 10 * MINUTE },
    body: { email: 'otro@torrentearcano.test' },
    field: { email: 7 },
    maxBytes: 4 * KB,
    steps: [...WRITE, ...JSON_BODY, ['field', 400, 'invalid_body']],
    clean: [400, 'email_mismatch'],
  },
  {
    name: 'GET /api/notas',
    handler: route(handleNotesGet),
    limit: READ,
    query: [`?guide=${GUIDE}`, ''],
    steps: [OFF, ['query', 400, 'invalid_guide'], SESSION, LIMIT],
    clean: [200],
  },
  {
    name: 'PUT /api/notas',
    handler: route(handleNotesPut),
    method: 'PUT',
    limit: PROGRESS,
    body: { guide: GUIDE, step: '6740a1b2c3d4e5f6a7b8c9d0', text: 'x' },
    field: { guide: 'x' },
    maxBytes: 8 * KB,
    steps: [
      ...WRITE,
      ...STRICT_BODY,
      ['field', 400, 'invalid_guide'],
      ['free', 403, 'premium_required'],
    ],
    clean: [200],
  },
  {
    name: 'GET /api/cuenta/aventuras',
    handler: route((request, deps) => handleAdventuresGet(request, async () => [], deps)),
    limit: READ,
    query: [`?profile=${MISSING}`, '?profile=lin'],
    steps: [OFF, ['query', 400, 'invalid_profile'], SESSION, LIMIT],
    clean: [404],
  },
  {
    name: 'GET /api/equipo',
    handler: route(handleTeamGet),
    limit: READ,
    query: ['?q=1', ''],
    steps: [OFF, SESSION, LIMIT, ['free', 403, 'premium_required'], ['query', 400, 'bad_request']],
    clean: [200],
  },
  {
    name: 'GET /api/equipo/checklists',
    handler: (request, _id, deps) =>
      handleTeamChecklistsGet(
        request,
        { models: () => Promise.resolve([]), routes: () => Promise.resolve({}) },
        deps,
      ),
    limit: READ,
    query: [`?p=${MISSING}`, '?p=x'],
    steps: [OFF, BAD_QUERY, SESSION, LIMIT, ['free', 403, 'premium_required']],
    clean: [200],
  },
  {
    name: 'GET /api/grupos',
    handler: route(handleGroupsGet),
    limit: READ,
    query: [`?checklist=1&profile=${MISSING}`, ''],
    steps: [OFF, SESSION, LIMIT, ['query', 400, 'bad_request']],
    clean: [404, 'not_found'],
  },
  {
    name: 'POST /api/grupos',
    handler: route(handleGroupsCreate),
    method: 'POST',
    limit: PROGRESS,
    body: { checklist: 1, profile: MISSING },
    field: { checklist: 0 },
    maxBytes: KB,
    steps: [...WRITE, ...GROUP_BODY, ['field', 400, 'bad_request']],
    clean: [404, 'not_found'],
  },
  {
    name: 'POST /api/grupos/:id/enlace',
    handler: handleGroupInvite as Handler,
    method: 'POST',
    limit: PROGRESS,
    steps: [...WRITE, ['id', 404, 'not_found']],
    clean: [404, 'not_found'],
  },
  {
    name: 'DELETE /api/grupos/:id',
    handler: handleGroupDelete as Handler,
    method: 'DELETE',
    limit: PROGRESS,
    steps: [...WRITE, ['id', 404, 'not_found']],
    clean: [404, 'not_found'],
  },
  {
    name: 'DELETE /api/grupos/:id/miembros/:profile',
    handler: (request, id, deps) => handleGroupMemberDelete(request, MISSING, id, deps),
    method: 'DELETE',
    limit: PROGRESS,
    steps: [...WRITE, ['id', 404, 'not_found']],
    clean: [404, 'not_found'],
  },
  {
    name: 'POST /api/grupos/invitacion/:code',
    handler: handleGroupJoin as Handler,
    method: 'POST',
    limit: PROGRESS,
    body: { profile: MISSING },
    field: { profile: 'x' },
    maxBytes: KB,
    steps: [...WRITE, ...GROUP_BODY, ['field', 400, 'bad_request'], ['id', 404, 'not_found']],
    clean: [404, 'not_found'],
  },
  {
    name: 'GET /api/planificador',
    handler: route(handlePlannerGet),
    steps: [OFF, SESSION, ['free', 403, 'premium_required']],
    clean: [200],
  },
  {
    name: 'GET /api/regiones/:slug',
    handler: (request, _id, deps) =>
      handleRegionsGet(request, 'lista-ocre', {
        ...(deps as object),
        render: async () => '<div data-sl-view="region"></div>',
      }),
    limit: READ,
    steps: [OFF, SESSION, LIMIT, ['free', 403, 'premium_required']],
    clean: [200],
  },
  {
    name: 'GET /api/comentarios',
    handler: route(handleCommentsGet),
    query: [`?guide=${GUIDE}`, ''],
    steps: [OFF, ['query', 400, 'invalid_guide']],
    clean: [200],
    cache: 'public, max-age=0, s-maxage=60',
  },
  {
    name: 'GET /api/comentarios/miembro',
    handler: route(handleMemberCommentsGet),
    query: [`?guide=${GUIDE}`, ''],
    steps: [OFF, ['query', 400, 'invalid_guide'], SESSION],
    clean: [200],
  },
  {
    name: 'GET /api/juegos/clasificacion',
    handler: route(handleLadder),
    steps: [OFF],
    clean: [200],
    cache: 'public, max-age=0, s-maxage=60',
  },
  {
    name: 'GET /api/juegos/clasificacion/miembro',
    handler: route(handleMemberLadder),
    steps: [OFF, SESSION],
    clean: [200],
  },
  {
    name: 'POST /api/juegos/reto',
    handler: route(handleChallenge),
    method: 'POST',
    limit: GAMES,
    body: { game: 'mapa' },
    field: { game: 'otro' },
    maxBytes: 4 * KB,
    steps: [...WRITE, ...STRICT_BODY, ['field', 400, 'invalid']],
    clean: [200],
  },
  {
    name: 'POST /api/juegos/reto/respuesta',
    handler: route(handleChallengeAnswer),
    method: 'POST',
    limit: GAMES,
    body: { token: 'x', answer: null, elapsed: 0 },
    maxBytes: 4 * KB,
    steps: [...WRITE, ...STRICT_BODY],
    clean: [400, 'invalid'],
  },
  {
    name: 'POST /api/comentarios',
    handler: route(handleCommentsPost),
    method: 'POST',
    limit: { key: 'comments', max: 5, windowMs: HOUR },
    body: { guideId: GUIDE, body: 'Hola' },
    character: true,
    field: { guideId: 'x' },
    maxBytes: 8 * KB,
    steps: [
      OFF,
      ORIGIN_403,
      SESSION,
      ...STRICT_BODY,
      ['field', 400, 'invalid_guide'],
      BLOCKED,
      LIMIT,
    ],
    clean: [201],
  },
  {
    name: 'PATCH /api/comentarios/:id',
    handler: handleCommentPatch as Handler,
    method: 'PATCH',
    limit: EDITS,
    body: { body: 'Hola' },
    field: { body: '' },
    maxBytes: 8 * KB,
    steps: [
      OFF,
      ORIGIN_403,
      SESSION,
      ['id', 404],
      LIMIT,
      ...STRICT_BODY,
      ['field', 400, 'invalid_body'],
    ],
    clean: [404],
  },
  {
    name: 'DELETE /api/comentarios/:id',
    handler: handleCommentDelete as Handler,
    method: 'DELETE',
    limit: EDITS,
    steps: [OFF, ORIGIN_403, SESSION, ['id', 404], LIMIT],
    clean: [404],
  },
  {
    name: 'POST /api/comentarios/:id/reporte',
    handler: handleCommentReport as Handler,
    method: 'POST',
    limit: { key: 'comment-reports', max: 20, windowMs: HOUR },
    body: { reason: 'spam' },
    field: { reason: 'x' },
    maxBytes: 8 * KB,
    steps: [
      OFF,
      ORIGIN_403,
      SESSION,
      ['id', 404],
      ...STRICT_BODY,
      ['field', 400, 'invalid_reason'],
      LIMIT,
    ],
    clean: [404],
  },
  {
    name: 'GET /api/guardadas',
    handler: route(handleSavedGuidesGet),
    steps: [OFF, SESSION],
    clean: [200],
  },
  {
    name: 'PUT /api/guardadas/:id',
    handler: (request, id, deps) =>
      handleSavedGuidePut(request, id === MISSING ? String(GUIDE) : id, deps),
    method: 'PUT',
    limit: SAVED,
    steps: [...WRITE, ['id', 404, 'unknown_guide'], ['free', 403, 'premium_required']],
    clean: [404, 'unknown_guide'],
  },
  {
    name: 'DELETE /api/guardadas/:id',
    handler: (request, id, deps) =>
      handleSavedGuideDelete(request, id === MISSING ? String(GUIDE) : id, deps),
    method: 'DELETE',
    limit: SAVED,
    steps: [...WRITE, ['id', 404, 'unknown_guide']],
    clean: [204],
  },
  {
    name: 'POST /api/guardadas/:id/visto',
    handler: (request, id, deps) =>
      handleSavedGuideSeen(request, id === MISSING ? String(GUIDE) : id, deps),
    method: 'POST',
    limit: SAVED,
    steps: [...WRITE, ['id', 404, 'unknown_guide']],
    clean: [204],
  },
  {
    name: 'GET /api/tablero',
    handler: route(handleBoardList),
    query: ['', '?server=nada'],
    steps: [...READS, BAD_QUERY],
    clean: [200],
  },
  {
    name: 'GET /api/tablero/destinos',
    handler: route(handleBoardTargets),
    query: ['?q=maz', ''],
    steps: [...READS, BAD_QUERY],
    clean: [200],
  },
  {
    name: 'GET /api/tablero/mios',
    handler: route(handleBoardMine),
    steps: [...READS],
    clean: [200],
  },
  {
    name: 'GET /api/tablero/novedades',
    handler: route(handleBoardNews),
    steps: [...READS],
    clean: [200],
  },
  {
    name: 'GET /api/tablero/resumen',
    handler: route(handleBoardSummary),
    query: ['?guide=x', ''],
    steps: [...READS, BAD_QUERY],
    clean: NOT_FOUND,
  },
  {
    name: 'GET /api/tablero/:id',
    handler: handleBoardPost,
    query: ['', '?before=x'],
    steps: [...READS, BAD_QUERY],
    clean: NOT_FOUND,
  },
  {
    name: 'POST /api/tablero',
    handler: route(handleBoardPublish),
    method: 'POST',
    limit: BOARD_EDITS,
    body: { kind: 'dungeon', ref: DUNGEON, needed: 1, body: 'Hola' },
    field: { needed: 0 },
    maxBytes: 8 * KB,
    character: true,
    steps: [...WRITES, ...TALK_BODY, BLOCKED, ['free', 403, 'premium_required'], SERVER],
    clean: [409, 'level_required'],
  },
  {
    name: 'PATCH /api/tablero/:id',
    handler: handleBoardChange,
    method: 'PATCH',
    limit: BOARD_EDITS,
    body: { action: 'full' },
    field: { action: 'nada' },
    maxBytes: 8 * KB,
    steps: [...WRITES, ...TALK_BODY, ['id', 404, 'not_found'], BLOCKED],
    clean: NOT_FOUND,
  },
  {
    name: 'DELETE /api/tablero/:id',
    handler: handleBoardDelete,
    method: 'DELETE',
    limit: BOARD_EDITS,
    steps: [...WRITES, LIMIT],
    clean: NOT_FOUND,
  },
  {
    name: 'POST /api/tablero/:id/mensajes',
    handler: handleBoardMessage,
    method: 'POST',
    limit: BOARD_EDITS,
    body: { body: 'Hola' },
    field: { level: 0 },
    maxBytes: 8 * KB,
    steps: [...WRITES, ...TALK_BODY, ['id', 404, 'not_found'], BLOCKED],
    clean: NOT_FOUND,
  },
  {
    name: 'POST /api/tablero/:id/visto',
    handler: handleBoardSeen,
    method: 'POST',
    limit: BOARD_EDITS,
    body: { until: '2026-12-24T00:00:00.000Z' },
    field: { until: 'ayer' },
    maxBytes: 8 * KB,
    steps: [...WRITES, ...TALK_BODY],
    clean: NOT_FOUND,
  },
  {
    name: 'POST /api/tablero/:id/reporte',
    handler: handleBoardReport,
    method: 'POST',
    limit: { key: 'board-reports', max: 20, windowMs: HOUR },
    body: { reason: 'spam' },
    field: { reason: 'nada' },
    maxBytes: 8 * KB,
    steps: [...WRITES, ...TALK_BODY],
    clean: NOT_FOUND,
  },
  {
    name: 'GET /api/tablero/bloqueos',
    handler: route(handleBoardMutes),
    steps: [...READS],
    clean: [200],
  },
  {
    name: 'PUT /api/tablero/bloqueos/:personId',
    handler: handleBoardMute,
    method: 'PUT',
    limit: BOARD_EDITS,
    steps: [...WRITES, LIMIT],
    clean: NOT_FOUND,
  },
  {
    name: 'DELETE /api/tablero/bloqueos/:personId',
    handler: handleBoardUnmute,
    method: 'DELETE',
    limit: BOARD_EDITS,
    steps: [...WRITES, LIMIT],
    clean: [204],
  },
  {
    name: 'GET /api/intercambios/resumen',
    handler: route(handleTradeSummary),
    limit: TRADE_SEARCHES,
    query: ['', '?profile=nada'],
    character: true,
    steps: [...READS, BAD_QUERY, LIMIT],
    clean: [200],
  },
  {
    name: 'GET /api/intercambios/gente',
    handler: route(handleTradePeople),
    limit: TRADE_SEARCHES,
    query: ['', '?alma=nada'],
    character: true,
    steps: [...READS, BAD_QUERY, SERVER, LIMIT],
    clean: [200],
  },
  {
    name: 'GET /api/intercambios/gente/:profileId',
    handler: handleTradePerson,
    limit: TRADE_READS,
    query: ['', '?profile=nada'],
    character: true,
    steps: [...READS, LIMIT, BAD_QUERY, SERVER],
    clean: NOT_FOUND,
  },
  {
    name: 'GET /api/intercambios/lista',
    handler: route(handleTradeList),
    limit: TRADE_READS,
    query: ['', '?profile=nada'],
    character: true,
    steps: [...READS, LIMIT, BAD_QUERY],
    clean: [200],
  },
  {
    name: 'PUT /api/intercambios/lista',
    handler: route(handleTradeListChange),
    method: 'PUT',
    limit: TRADE_EDITS,
    body: { listed: true },
    field: { listed: 'si' },
    maxBytes: 8 * KB,
    character: true,
    steps: [...WRITES, ...TALK_BODY, BLOCKED, ['free', 403, 'premium_required'], SERVER],
    clean: [200],
  },
  {
    name: 'GET /api/intercambios/novedades',
    handler: route(handleTradeNews),
    limit: TRADE_READS,
    steps: [...READS, LIMIT],
    clean: [200],
  },
  {
    name: 'GET /api/intercambios',
    handler: route(handleMyTrades),
    limit: TRADE_READS,
    steps: [...READS, LIMIT],
    clean: [200],
  },
  {
    name: 'GET /api/intercambios/:id',
    handler: handleTrade,
    limit: TRADE_READS,
    query: ['', '?before=x'],
    steps: [...READS, BAD_QUERY, LIMIT],
    clean: NOT_FOUND,
  },
  {
    name: 'POST /api/intercambios',
    handler: route(handleOffer),
    method: 'POST',
    limit: TRADE_EDITS,
    body: { to: STRANGER, ...SIDES },
    field: { gives: [] },
    maxBytes: 8 * KB,
    character: true,
    steps: [...WRITES, ...TALK_BODY, BLOCKED, SERVER],
    clean: NOT_FOUND,
  },
  {
    name: 'POST /api/intercambios/:id/oferta',
    handler: handleCounterOffer,
    method: 'POST',
    limit: TRADE_EDITS,
    body: { round: 1, ...SIDES },
    field: { round: 0 },
    maxBytes: 8 * KB,
    steps: [...WRITES, ...TALK_BODY, ['id', 404, 'not_found'], BLOCKED],
    clean: NOT_FOUND,
  },
  {
    name: 'POST /api/intercambios/:id/estado',
    handler: handleTradeState,
    method: 'POST',
    limit: TRADE_EDITS,
    body: { round: 1, action: 'accept' },
    field: { action: 'nada' },
    maxBytes: 8 * KB,
    steps: [...WRITES, ...TALK_BODY, ['id', 404, 'not_found'], BLOCKED],
    clean: NOT_FOUND,
  },
  {
    name: 'POST /api/intercambios/:id/mensajes',
    handler: handleTradeMessage,
    method: 'POST',
    limit: TRADE_EDITS,
    body: { body: 'Hola' },
    field: { body: ' ' },
    maxBytes: 8 * KB,
    steps: [...WRITES, ...TALK_BODY, ['id', 404, 'not_found'], BLOCKED],
    clean: NOT_FOUND,
  },
  {
    name: 'POST /api/intercambios/:id/visto',
    handler: handleTradeSeen,
    method: 'POST',
    limit: TRADE_EDITS,
    body: { until: '2026-12-24T00:00:00.000Z' },
    field: { until: 'ayer' },
    maxBytes: 8 * KB,
    steps: [...WRITES, ...TALK_BODY],
    clean: NOT_FOUND,
  },
  {
    name: 'POST /api/intercambios/:id/reporte',
    handler: handleTradeReport,
    method: 'POST',
    limit: { key: 'trade-reports', max: 20, windowMs: HOUR },
    body: { reason: 'cheat' },
    field: { reason: 'nada' },
    maxBytes: 8 * KB,
    steps: [...WRITES, ...TALK_BODY],
    clean: NOT_FOUND,
  },
]

const named = (name: string) => ROUTES.find((target) => target.name === name)!

/** Cada contador de la base de cada ruta. */
type Limited = Route & { limit: NonNullable<Route['limit']> }
const WITH_CODE = {
  ...named('POST /api/cuenta/exportar'),
  body: { code: '123456', challenge: 'x' },
}
const isLimited = (target: Route): target is Limited => target.limit !== undefined
/** Las que se cuentan en la memoria del proceso. */
const COUNTED_READS = ROUTES.filter(isLimited).filter(({ limit }) => limit.inMemory)
const LIMITED: Limited[] = [
  ...ROUTES.filter(isLimited).filter(({ limit }) => !limit.inMemory),
  {
    ...named('POST /api/cuenta/codigo'),
    limit: { key: 'account-code-send-day', max: 10, windowMs: 24 * HOUR },
    others: ['account-code-send'],
  },
  {
    ...WITH_CODE,
    limit: { key: 'account-code-check', max: 5, windowMs: 10 * MINUTE },
    others: ['account-export', 'account-code-check-day'],
  },
  {
    ...WITH_CODE,
    limit: { key: 'account-code-check-day', max: 20, windowMs: 24 * HOUR },
    others: ['account-export', 'account-code-check'],
  },
]

let payload: Payload
const created: string[] = []
const members = {} as Record<'free' | 'premium' | 'blocked' | 'blockedFree', string>

type SessionAsk = { headers: Headers; query?: { disableCookieCache?: boolean } }

const auth = {
  api: {
    getSession: async ({ headers }: SessionAsk) => {
      const id = headers.get('x-miembro')
      return id
        ? { user: { id, name: 'Aventurera', email: `contrato-${id}@torrentearcano.test` } }
        : null
    },
  },
}

const deps = (extra: Record<string, unknown> = {}) =>
  ({
    auth,
    db: payload.db.drizzle,
    now: () => NOW,
    env: ENV,
    guidePublished: async () => true,
    guides: async () => [],
    places: async () => ({
      targets: { [`dungeon:${DUNGEON}`]: { name: 'Mazmorra', level: 200 } },
      checklists: {},
      steps: {},
      guides: {},
    }),
    souls: async () => SOULS,
    checklistOf: async () => null,
    read: async () => ({ dofus: [], quests: {}, dungeons: {}, items: {} }),
    ...extra,
  }) as never

async function newMember(premium: boolean): Promise<string> {
  const id = randomUUID()
  await payload.db.drizzle
    .insert(member)
    .values({ id, name: 'Aventurera', email: `contrato-${id}@torrentearcano.test` })
  created.push(id)
  if (premium) {
    await payload.db.drizzle
      .insert(memberEntitlement)
      .values({ memberId: id, source: 'manual', plan: 'beta', status: 'active' })
  }
  return id
}

function bodyWith(target: Route, defects: ReadonlySet<Defect>): string | undefined {
  if (!target.body) return undefined
  // Un cuerpo solo puede estar mal de una forma: la primera que toca mirar.
  const [first] = target.steps.flatMap(([defect]) =>
    BODY_DEFECTS.includes(defect) && defects.has(defect) ? [defect as BodyDefect] : [],
  )
  if (first === 'size') return 'x'.repeat(target.maxBytes! + 1)
  if (first === 'json') return '{roto'
  if (first === 'shape') return '[]'
  if (first === 'keys') return JSON.stringify({ ...target.body, deMas: 1 })
  return JSON.stringify(first === 'field' ? { ...target.body, ...target.field } : target.body)
}

const memberWith = (defects: ReadonlySet<Defect>) => {
  if (defects.has('blocked')) return members[defects.has('free') ? 'blockedFree' : 'blocked']
  return members[defects.has('free') ? 'free' : 'premium']
}

/** El personaje de esa cuenta, uno solo. */
async function giveCharacter(memberId: string, server: string | null, id?: string) {
  const { drizzle } = payload.db
  await drizzle.delete(memberProfile).where(eq(memberProfile.memberId, memberId))
  await drizzle
    .insert(memberProfile)
    .values({ id, memberId, name: 'Ana', isDefault: true, breedId: 4, server })
}

const clearCounters = (memberId: string, keys: string[]) =>
  payload.db.drizzle.delete(memberRateLimit).where(
    inArray(
      memberRateLimit.key,
      keys.map((key) => `${key}:${memberId}`),
    ),
  )

/** La petición con estos defectos y el contador de la ruta a cero, o gastado con `limit`. */
async function call(
  target: Route,
  defects: ReadonlySet<Defect>,
  extra: Record<string, unknown> = {},
): Promise<Response> {
  if (target.limit) {
    const { key, windowMs, inMemory } = target.limit
    const memberId = memberWith(defects)
    clearMemoryLimits()
    await clearCounters(memberId, [key])
    if (defects.has('limit') && inMemory) await spendReads(memberId, NOW)
    else if (defects.has('limit')) {
      await payload.db.drizzle.insert(memberRateLimit).values({
        id: randomUUID(),
        key: `${key}:${memberId}`,
        count: 1_000_000,
        lastRequest: NOW + windowMs,
      })
    }
  }
  return request(target, defects, extra)
}

async function request(
  target: Route,
  defects: ReadonlySet<Defect>,
  extra: Record<string, unknown> = {},
): Promise<Response> {
  const memberId = memberWith(defects)
  const headers = new Headers({ origin: defects.has('origin') ? 'https://otro.test' : ORIGIN })
  if (!defects.has('session')) headers.set('x-miembro', memberId)
  if (target.body) {
    const good = target.name.includes('avatar') ? 'image/png' : 'application/json; charset=utf-8'
    headers.set('content-type', defects.has('type') ? 'text/plain' : good)
  }
  if (target.character) await giveCharacter(memberId, defects.has('server') ? null : 'Tal Kasha')
  const flags = {
    MEMBERS_ENABLED: defects.has('off') ? '' : '1',
    BOARD_ENABLED: defects.has('switch') ? '' : '1',
    TRADES_ENABLED: defects.has('switch') ? '' : '1',
  }
  for (const [name, value] of Object.entries(flags)) vi.stubEnv(name, value)
  const env = { ...ENV, ...flags }
  const [good = '', bad = ''] = target.query ?? []
  return target.handler(
    new Request(`${ORIGIN}/api/x${defects.has('query') ? bad : good}`, {
      method: target.method ?? 'GET',
      headers,
      body: bodyWith(target, defects),
    }),
    defects.has('id') ? 'no-vale' : MISSING,
    deps({ env, ...extra }),
  )
}

/** La respuesta entera de un error: código, cuerpo y todas las cabeceras. */
async function shown(response: Response) {
  const headers = Object.fromEntries(response.headers)
  delete headers['set-cookie']
  return { status: response.status, body: await response.text(), headers }
}

function refusal(target: Route, status: number, error?: string) {
  return {
    status,
    body: error ? JSON.stringify({ error }) : '',
    headers: {
      'cache-control': NO_STORE,
      ...(error && { 'content-type': 'application/json' }),
      ...(status === 429 && { 'retry-after': String(target.limit!.windowMs / 1000) }),
    },
  }
}

beforeAll(async () => {
  payload = await startPayload()
  await giveCharacter(await newMember(false), 'Tal Kasha', STRANGER)
})

beforeEach(async () => {
  vi.stubEnv('MEMBERS_BETA', '')
  vi.stubEnv('MEMBERS_BETA_EMAILS', '')
  captureException.mockClear()
  members.free = await newMember(false)
  members.premium = await newMember(true)
  members.blocked = await newMember(true)
  members.blockedFree = await newMember(false)
  await payload.db.drizzle
    .insert(memberCommentBlock)
    .values([{ memberId: members.blocked }, { memberId: members.blockedFree }])
})

afterEach(() => {
  vi.unstubAllEnvs()
})

afterAll(async () => {
  await payload.db.drizzle.delete(member).where(inArray(member.id, created))
  const keys = LIMITED.map(({ limit }) => limit.key)
  for (const id of created) await clearCounters(id, keys)
  await payload.destroy()
})

/** Las que contestan lo mismo a todos, sin mirar quién pregunta. */
const PUBLIC = ['GET /api/comentarios', 'GET /api/juegos/clasificacion']

describe.each(ROUTES)('$name', (target) => {
  it('contesta en su orden a cada cosa que está mal', async () => {
    for (const [index, [defect, status, error]] of target.steps.entries()) {
      const left = new Set(target.steps.slice(index).map(([name]) => name))
      expect(await shown(await call(target, left)), defect).toEqual(refusal(target, status, error))
    }
    expect(captureException).not.toHaveBeenCalled()
  })

  it('solo la cuenta mira la sesión sin la caché de la cookie, y las públicas no la miran', async () => {
    const getSession = vi.fn(async (_ask: SessionAsk) => null)
    await call(target, new Set(['session']), { auth: { api: { getSession } } })
    const fresh = target.name.startsWith('POST /api/cuenta/') && !target.name.endsWith('avatar')
    const asked = getSession.mock.calls.map(([ask]) => ask.query)
    if (PUBLIC.includes(target.name)) expect(asked).toEqual([])
    else expect(asked).toEqual([fresh ? { disableCookieCache: true } : undefined])
  })

  it('sin nada mal, sigue adelante', async () => {
    const [status, error] = target.clean
    const response = await call(target, new Set())
    expect(response.status).toBe(status)
    expect(response.headers.get('cache-control')).toBe(target.cache ?? NO_STORE)
    if (error) expect(await response.json()).toMatchObject({ error })
    expect(captureException).not.toHaveBeenCalled()
  })

  it('un fallo de dentro es un 500 sin cuerpo ni caché, y llega a Sentry una vez', async () => {
    const failure = new Error('se cayó')
    const fail = () => {
      throw failure
    }
    const db = new Proxy({}, { get: () => fail })
    expect(await shown(await call(target, new Set(), { db }))).toEqual(refusal(target, 500))
    expect(captureException.mock.calls).toEqual([[failure]])
  })
})

// Las claves viven en Postgres y las ventanas y el Retry-After los ve el navegador: ninguno cambia.
describe('los contadores', () => {
  const CLEAN = new Set<Defect>()

  const counters = async (memberId: string) => {
    const rows = await payload.db.drizzle
      .select({ key: memberRateLimit.key, count: memberRateLimit.count })
      .from(memberRateLimit)
      .where(like(memberRateLimit.key, `%:${memberId}`))
    return Object.fromEntries(rows.map(({ key, count }) => [key.split(':')[0], count]))
  }

  it.each(LIMITED)('$name: $limit.key, $limit.max cada $limit.windowMs ms', async (target) => {
    const { limit, others = [] } = target
    const me = members.premium
    const at = async (now: number) => {
      await clearCounters(me, others)
      return request(target, CLEAN, { now: () => now })
    }

    expect((await at(NOW)).status).not.toBe(429)
    expect(await counters(me)).toEqual(
      Object.fromEntries([limit.key, ...others].map((key) => [key, 1])),
    )

    await payload.db.drizzle
      .update(memberRateLimit)
      .set({ count: limit.max - 1 })
      .where(eq(memberRateLimit.key, `${limit.key}:${me}`))
    expect((await at(NOW + 1)).status).not.toBe(429)

    // La ventana es fija: cuenta desde la primera petición, y gastarla no la alarga.
    for (const now of [NOW + 2, NOW + limit.windowMs - 1]) {
      expect(await shown(await at(now))).toEqual(refusal(target, 429, 'rate_limited'))
    }
    expect((await at(NOW + limit.windowMs)).status).not.toBe(429)
    expect((await counters(me))[limit.key]).toBe(1)
  })

  it.each(COUNTED_READS)('$name: $limit.key en memoria, sin fila en la base', async (target) => {
    const { limit } = target
    const at = (now: number) => request(target, CLEAN, { now: () => now })

    clearMemoryLimits()
    await spendReads(members.premium, NOW)
    for (const now of [NOW + 2, NOW + limit.windowMs - 1]) {
      expect(await shown(await at(now))).toEqual(refusal(target, 429, 'rate_limited'))
    }
    expect((await at(NOW + limit.windowMs)).status).not.toBe(429)
    expect(await counters(members.premium)).toEqual({})
  })

  it('todos se borran con la cuenta', () => {
    const erased = rateKeysOf('lin', 'lin@torrentearcano.test', ENV)
    expect(erased).toEqual(expect.arrayContaining(LIMITED.map(({ limit }) => `${limit.key}:lin`)))
  })
})

it('GET /api/planificador: la cuenta que se borra a mitad es un 401, y no un error del sitio', async () => {
  const target = named('GET /api/planificador')
  const read = async () => {
    await payload.db.drizzle.delete(member).where(eq(member.id, members.premium))
    throw new MemberGoneError()
  }
  expect(await shown(await call(target, new Set(), { read }))).toEqual(refusal(target, 401))
  expect(captureException).not.toHaveBeenCalled()
})

// Las rutas preguntan a Payload como un visitante: un borrador no existe para nadie.
it('comentar y crear un grupo solo valen en una guía o una checklist publicadas', async () => {
  const tag = randomUUID()
  const create = (collection: 'quest-guides' | 'checklists', status: 'published' | 'draft') => {
    const shared = {
      slug: `${collection}-${tag}-${status}`,
      state: 'published',
      _status: status,
    } as const
    return collection === 'checklists'
      ? payload.create({ collection, data: { ...shared, name: 'Contrato', order: 990 } })
      : payload.create({ collection, data: { ...shared, title: 'Contrato' } })
  }
  const guides = [await create('quest-guides', 'published'), await create('quest-guides', 'draft')]
  const lists = [await create('checklists', 'published'), await create('checklists', 'draft')]
  try {
    expect(await Promise.all(guides.map(({ id }) => guidePublishedInPayload(id)))).toEqual([
      true,
      false,
    ])
    expect(await Promise.all(lists.map(({ id }) => readChecklistInfo(id)))).toEqual([
      { id: lists[0]!.id, slug: `checklists-${tag}-published`, name: 'Contrato', stepIds: [] },
      null,
    ])
  } finally {
    for (const { id } of guides) await payload.delete({ collection: 'quest-guides', id })
    for (const { id } of lists) await payload.delete({ collection: 'checklists', id })
  }
})

// SA-33: el progreso, los personajes y el avatar leen el cuerpo como las demás rutas.
describe('el lector de cuerpos', () => {
  const send = (target: Route, body: BodyInit) =>
    target.handler(
      new Request(`${ORIGIN}/api/x`, {
        method: target.method,
        headers: {
          origin: ORIGIN,
          'x-miembro': members.premium,
          'content-type': target.name.includes('avatar') ? 'image/png' : 'application/json',
        },
        body,
        duplex: 'half',
      } as RequestInit),
      MISSING,
      deps(),
    )

  beforeEach(() => vi.stubEnv('MEMBERS_ENABLED', '1'))

  it.each([
    'POST /api/progress',
    'POST /api/progress/imports',
    'POST /api/personajes',
    'PATCH /api/personajes/:id',
    'POST /api/cuenta/avatar',
    'PUT /api/notas',
  ])('%s: demasiado grande es 413 aunque no se pueda cortar la subida', async (name) => {
    const target = named(name)
    const body = new ReadableStream({
      start: (controller) => controller.enqueue(new Uint8Array(target.maxBytes! + 1)),
      cancel: () => Promise.reject(new Error('la conexión ya no está')),
    })
    expect(await shown(await send(target, body))).toEqual(refusal(target, 413, 'too_large'))
    expect(captureException).not.toHaveBeenCalled()
  })

  it.each([
    'POST /api/progress',
    'POST /api/progress/imports',
    'POST /api/personajes',
    'PATCH /api/personajes/:id',
    'PUT /api/notas',
  ])('%s: acepta un JSON que empieza por la marca BOM', async (name) => {
    const target = named(name)
    const response = await send(target, `\uFEFF${JSON.stringify(target.body)}`)
    expect(response.status).toBe(target.clean[0])
  })
})
