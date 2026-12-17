/* eslint-disable @next/next/no-img-element -- arte decorativo con tamaño fijo, sin el optimizador
   de Next (como la columna de arte de /entrar) */
import astrub from '@/components/members/entrar/art/astrub-1200.webp'
import { NEW_TAB, NewTabNote } from '@/components/site/NewTab'

import './premium-page.css'

// Los textos de /premium, copiados del prototipo premium-bloqueos. Ni una palabra sobre cobros
// ni sobre cómo se concedió Premium: todavía no se puede pagar y la página es la misma para todos.
const s = {
  eyebrow: 'Torrente Arcano',
  title: 'Premium',
  lead: 'Más personajes, todos tus dispositivos, la web sin anuncios y herramientas para avanzar más rápido. Y una forma de apoyar el trabajo de Torre. Todo lo que ya usas sigue siendo gratis.',
  soon: {
    title: 'Muy pronto',
    tag: 'Próximamente',
    text: 'Premium está por llegar. El día que abra lo anunciamos en Discord y podrás activarlo desde esta página.',
    cta: 'Unirme al Discord',
  },
  compare: {
    title: 'Gratis y Premium',
    label: 'Qué tiene cada plan',
    free: 'Gratis',
    premium: 'Premium',
    included: 'Incluido',
  },
  includes: {
    title: 'Qué incluye',
    profiles: {
      title: 'Un perfil por cada personaje',
      text: 'Crea un perfil para cada personaje que juegas. Cada uno guarda su propio progreso, sin mezclarse con el de los demás.',
    },
    anywhere: {
      title: 'Entra donde quieras',
      text: 'En el computador, el celular y la tablet a la vez. Nadie te cierra la sesión.',
    },
  },
  devices: {
    title: (n: number) => `Con la cuenta gratis, tu sesión abierta en ${n} dispositivos`,
    text: 'Si entras en un tercero, cerramos la sesión del más antiguo. Lo que marcaste allí y aún no se había guardado se queda en ese navegador: solo se sube si vuelves a entrar en él.',
  },
  free: {
    title: 'Sigue siendo gratis',
    items: [
      'Todas las guías, completas.',
      'Las checklists, con tu progreso guardado en tu cuenta.',
      'Comentar en las guías.',
    ],
  },
  faq: {
    title: 'Preguntas',
    items: [
      {
        q: '¿Cuándo abre Premium?',
        a: 'Muy pronto. Lo anunciamos en Discord y en esta página el día que abra.',
      },
      {
        q: '¿Qué pasa con mis personajes si dejo Premium?',
        a: 'No se borra ninguno. El primero que creaste sigue como siempre. Los demás se pueden ver, pero no editar ni guardar progreso, hasta que vuelvas a Premium.',
      },
      {
        q: '¿Pierdo algo si me quedo en la cuenta gratis?',
        a: 'No. Tu personaje y tu progreso siguen en tu cuenta. Solo cuenta el límite de dispositivos de arriba.',
      },
    ],
  },
} as const

type Row = { name: string; hint?: string; free: string; premium?: string }

// Las dos primeras columnas son números o palabras; el resto, una marca en Premium.
const rows = (devices: number): Row[] => [
  {
    name: 'Personajes',
    hint: 'Cada uno con su propio progreso.',
    free: '1',
    premium: 'Los que quieras',
  },
  {
    name: 'Dispositivos a la vez',
    hint: 'Computador, celular, tablet…',
    free: String(devices),
    premium: 'Todos',
  },
  { name: 'Anuncios', free: 'Sí', premium: 'Ninguno' },
  {
    name: 'Modo compacto',
    hint: 'Las guías más densas: todo el paso a la vista, sin relleno.',
    free: '—',
  },
  {
    name: 'Misiones hechas en toda la web',
    hint: 'Marca una misión en su guía y sale hecha en las checklists, los logros y las guías de Dofus.',
    free: '—',
  },
  {
    name: 'Seguir donde ibas',
    hint: 'Desde el menú de tu cuenta, vuelve a la guía o checklist que dejaste, en el paso exacto.',
    free: '—',
  },
  {
    name: 'Mi equipo',
    hint: 'El progreso de todos tus personajes cruzado: qué misiones les faltan a unos y ya hizo otro.',
    free: '—',
  },
  {
    name: 'Planificador de Dofus',
    hint: 'Elige un Dofus y ve solo lo que le falta a tu personaje, en orden y agrupado por zona.',
    free: '—',
  },
  {
    name: 'Lista de compras',
    hint: 'Suma lo que necesitas para las misiones que te faltan y lo vas tachando mientras lo consigues.',
    free: '—',
  },
  {
    name: 'Notas en los pasos',
    hint: 'Tus propias notas en cualquier paso de una guía, solo para ti.',
    free: '—',
  },
  {
    name: 'Avisos de guías',
    hint: 'Te avisamos cuando Torre publica o actualiza una guía que sigues.',
    free: '—',
  },
  {
    name: 'Guías sin conexión',
    hint: 'Las guías que guardes se leen sin internet, en el celular o en una segunda pantalla.',
    free: '—',
  },
  {
    name: 'Guía encima del juego',
    hint: 'Los pasos, lo que necesitas y las coordenadas en una ventana que flota sobre Dofus.',
    free: '—',
  },
  {
    name: 'Archimonstruos',
    hint: 'Qué archimonstruos tiene cada personaje en sus piedras de alma, ordenados por zona.',
    free: '—',
  },
  {
    name: 'Checklists en grupo',
    hint: 'Una checklist compartida con tu grupo, con el progreso de cada uno.',
    free: '—',
  },
  {
    name: 'Temas Premium',
    hint: 'Bonta, Brâkmar y Ocre para la web, además de Amakna y Arcano.',
    free: '—',
  },
]

function Tick({ label }: { label?: string }) {
  return (
    <svg
      className="pr-tick"
      viewBox="0 0 24 24"
      aria-label={label}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
    >
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  )
}

/**
 * /premium (DESIGN.md, Account and Premium components). Es la misma para todos (ISR): nunca
 * sabe quién mira, así que no hay variante «Ya eres Premium». `freeDevices` y `discordUrl`
 * llegan de la configuración y de los ajustes del sitio.
 */
export function PremiumPage({
  discordUrl,
  freeDevices,
}: {
  discordUrl: string
  freeDevices: number
}) {
  return (
    <main className="pr" id="contenido" aria-labelledby="pr-title">
      <div className="pr__hero" aria-hidden="true">
        <img src={astrub.src} alt="" width={astrub.width} height={astrub.height} />
      </div>
      <div className="pr__col">
        <p className="pr__eyebrow">{s.eyebrow}</p>
        <h1 className="pr__title" id="pr-title">
          {s.title}
        </h1>
        <p className="pr__lead">{s.lead}</p>

        <section className="pr__soon" aria-labelledby="soon-t">
          <div className="pr__soon-head">
            <h2 id="soon-t">{s.soon.title}</h2>
            <span className="pr__tag">{s.soon.tag}</span>
          </div>
          <p>{s.soon.text}</p>
          <div className="pr__actions">
            <a className="pr__btn" href={discordUrl} {...NEW_TAB}>
              {s.soon.cta}
              <NewTabNote />
            </a>
          </div>
        </section>

        <section className="pr__sec" aria-labelledby="cmp-t">
          <h2 className="pr__h2" id="cmp-t">
            {s.compare.title}
          </h2>
          <div className="pr__cmp" role="table" aria-label={s.compare.label}>
            <div className="pr__row pr__row--head" role="row">
              <span role="columnheader" />
              <span role="columnheader">{s.compare.free}</span>
              <span role="columnheader" className="pr__prem">
                {s.compare.premium}
              </span>
            </div>
            {rows(freeDevices).map((row) => (
              <div className="pr__row" role="row" key={row.name}>
                <span role="rowheader">
                  <strong>{row.name}</strong>
                  {row.hint && <small>{row.hint}</small>}
                </span>
                <span role="cell">{row.free}</span>
                <span role="cell" className="pr__prem">
                  {row.premium ?? <Tick label={s.compare.included} />}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="pr__sec" aria-labelledby="inc-t">
          <h2 className="pr__h2" id="inc-t">
            {s.includes.title}
          </h2>
          <div className="pr__inc">
            <article className="pr__card">
              <h3>{s.includes.profiles.title}</h3>
              <p>{s.includes.profiles.text}</p>
            </article>
            <article className="pr__card">
              <h3>{s.includes.anywhere.title}</h3>
              <p>{s.includes.anywhere.text}</p>
            </article>
          </div>
        </section>

        <section className="pr__note pr__sec" role="note" aria-labelledby="dev-t">
          <strong id="dev-t">{s.devices.title(freeDevices)}</strong>
          <p>{s.devices.text}</p>
        </section>

        <section className="pr__sec" aria-labelledby="free-t">
          <h2 className="pr__h2" id="free-t">
            {s.free.title}
          </h2>
          <ul className="pr__ticks">
            {s.free.items.map((item) => (
              <li key={item}>
                <Tick />
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section className="pr__sec" aria-labelledby="faq-t">
          <h2 className="pr__h2" id="faq-t">
            {s.faq.title}
          </h2>
          <div className="pr__faq">
            {s.faq.items.map((item) => (
              <details key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}
