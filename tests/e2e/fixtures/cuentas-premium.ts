import pg from 'pg'

import { E2E_DATABASE_URL } from '../../../src/lib/db/dev-database.ts'

// Premium para un miembro de las pruebas E2E: una concesión manual sin fecha de fin, como la
// del panel («Cuentas de la web»), escrita en la base de pruebas, la misma que la del servidor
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

/** Rellena la cuenta con personajes creados hasta llegar a `total`, directo en la base. */
export async function fillCharacters(email: string, total: number): Promise<void> {
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL?.trim() || E2E_DATABASE_URL,
  })
  await client.connect()
  try {
    await client.query(
      `insert into member_profile (member_id, name, breed_id, gender, server)
       select m.id, 'Personaje ' || n, 1 + n % 12, 'm', 'Tal Kasha'
       from member m, generate_series(
         (select count(*) from member_profile p join member o on o.id = p.member_id
          where o.email = $1) + 1, $2::int) n
       where m.email = $1`,
      [email, total],
    )
  } finally {
    await client.end()
  }
}

/** Marca el primer paso de una checklist en el personaje principal, directo en la base. */
export async function doFirstStep(email: string, slug: string): Promise<void> {
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL?.trim() || E2E_DATABASE_URL,
  })
  await client.connect()
  try {
    const { rowCount } = await client.query(
      `insert into member_progress (profile_id, kind, key, value, at, removed)
       select p.id, 'step', s.step_id, '{"done": true}', $3, false
       from member m
       join member_profile p on p.member_id = m.id and p.is_default
       join checklists c on c.slug = $2
       join checklists_steps s on s._parent_id = c.id and s._order = 1
       where m.email = $1`,
      [email, slug, Date.now()],
    )
    if (rowCount !== 1) throw new Error(`No se marcó el primer paso de ${slug} de ${email}`)
  } finally {
    await client.end()
  }
}

/** Añade un personaje de antes de pedir el servidor, directo en la base: la API ya no lo admite. */
export async function addWithoutServer(email: string, name: string): Promise<void> {
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL?.trim() || E2E_DATABASE_URL,
  })
  await client.connect()
  try {
    await client.query(
      `insert into member_profile (member_id, name, breed_id, gender)
       select id, $2, 2, 'm' from member where email = $1`,
      [email, name],
    )
  } finally {
    await client.end()
  }
}

/** Le quita el Premium (la concesión revocada): queda como un Premium terminado. */
export async function lapsePremium(email: string): Promise<void> {
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL?.trim() || E2E_DATABASE_URL,
  })
  await client.connect()
  try {
    await client.query(
      `update member_entitlement set status = 'revoked', updated_at = now()
       where member_id = (select id from member where email = $1)`,
      [email],
    )
  } finally {
    await client.end()
  }
}
