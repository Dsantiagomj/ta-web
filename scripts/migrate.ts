// `pnpm migrate`: lanza `payload migrate`. Con --wait (el pre-deploy de Railway) reintenta
// mientras Postgres no conteste. La base de dev duerme con su web (Serverless) y despierta con
// la siguiente conexión, pero tarda en aceptarla: el primer `payload migrate` fallaba con
// "cannot connect to Postgres" y paraba cada despliegue de dev. Cualquier otro fallo es
// definitivo. Sin --wait (local, CI, E2E) es un `payload migrate` sin más.
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

type Result = { code: number; output: string }

type Options = {
  run?: (args: string[]) => Promise<Result>
  sleep?: (ms: number) => Promise<void>
  attempts?: number
  delayMs?: number
}

const CONNECTION_FAILURE = 'cannot connect to Postgres'

export function parseArgs(argv: string[]): { wait: boolean; args: string[] } {
  return { wait: argv.includes('--wait'), args: argv.filter((arg) => arg !== '--wait') }
}

/** Lanza `payload migrate`: muestra su salida y guarda una copia para revisarla. */
function runPayload(args: string[]): Promise<Result> {
  return new Promise((resolve, reject) => {
    const child = spawn('payload', ['migrate', ...args], { stdio: ['inherit', 'pipe', 'pipe'] })
    let output = ''
    child.stdout.on('data', (chunk: Buffer) => {
      process.stdout.write(chunk)
      output += chunk.toString()
    })
    child.stderr.on('data', (chunk: Buffer) => {
      process.stderr.write(chunk)
      output += chunk.toString()
    })
    child.on('error', reject)
    child.on('close', (code) => resolve({ code: code ?? 1, output }))
  })
}

export async function migrate(argv: string[], options: Options = {}): Promise<number> {
  const {
    run = runPayload,
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    // 12 intentos cada 10 s: unos dos minutos para que la base despierte.
    attempts = 12,
    delayMs = 10_000,
  } = options
  const { wait, args } = parseArgs(argv)
  const maxAttempts = wait ? attempts : 1

  for (let attempt = 1; ; attempt++) {
    const { code, output } = await run(args)
    if (code === 0 || attempt >= maxAttempts || !output.includes(CONNECTION_FAILURE)) return code
    console.error(
      `Postgres aún no contesta (intento ${attempt}/${maxAttempts}); reintento en ${delayMs / 1000} s`,
    )
    await sleep(delayMs)
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await migrate(process.argv.slice(2))
}
