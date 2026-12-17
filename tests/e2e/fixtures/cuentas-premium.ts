import pg from 'pg'

import { E2E_DATABASE_URL } from '../../../src/lib/db/dev-database.ts'

// Premium para un miembro de las pruebas E2E: una concesión manual sin fecha de fin, como la
// del panel («Premium de la beta»), escrita en la base de pruebas, la misma que la del servidor
// (tests/e2e/app-server.ts). Las pruebas de integración ya cubren la concesión del panel.
export async function grantPremium(email: string): Promise<void> {
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL?.trim() || E2E_DATABASE_URL,
  })
  await client.connect()
  try {
    const { rowCount } = await client.query(
      `insert into member_entitlement (member_id, source, plan, status)
       select id, 'manual', 'beta', 'active' from member where email = $1`,
      [email],
    )
    if (rowCount !== 1) throw new Error(`No hay un miembro con el correo ${email}`)
  } finally {
    await client.end()
  }
}
