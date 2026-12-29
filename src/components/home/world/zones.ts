/**
 * Las zonas del mapa de la portada, de la más visitada a la menos, y sus tres misiones más leídas
 * (Umami, 28 días, leído el 2026-12-28; sin las de temporada). `anchor` es la de /metalogros, de
 * donde salen su nombre y su personaje; una zona o una misión que no está publicada no sale.
 */
export const WORLD_ZONES = [
  {
    anchor: 'astrub',
    guides: ['aqui-huele-a-gas', 'leyenda-del-otono', 'verdaderas-ratas-de-biblioteca'],
  },
  {
    anchor: 'isla-de-frigost',
    guides: ['los-monologos-de-la-vacuna', 'maldicion', 'star-ski-y-dutch'],
  },
  {
    anchor: 'dimensiones-divinas',
    guides: ['la-ciudad-del-mal-innombrable', 'oricomania', 'voyage-voyage'],
  },
  {
    anchor: 'selocalipsis',
    guides: ['el-despertar-de-pandala', 'en-la-encrucijada-de-los-mundos', 'cada-cosa-a-su-tiempo'],
  },
  {
    anchor: 'archipielago-wabbit',
    guides: ['viaje-al-centro-del-wabbit', 'es-un-hueso-de-wabbit', 'expedicion-culinaria'],
  },
  {
    anchor: 'reino-de-amakna',
    guides: ['fantasmas-contra-fantasmas', 'que-no-te-toquen-las-bolas', 'pobre-patata'],
  },
  {
    anchor: 'sufokia',
    guides: [
      'embarcado-en-una-investigacion',
      'estrellas-para-tu-michelin',
      'collar-de-perlas-en-vinagreta',
    ],
  },
  {
    anchor: 'incarnam',
    guides: ['vestigios-de-leyenda', 'transporte-unico', 'un-pueblo-sobre-las-nubes'],
  },
  {
    anchor: 'isla-de-moon',
    guides: ['esqueletos-y-amuletos', 'olor-a-vacaciones', 'cita-con-la-luna'],
  },
  {
    anchor: 'isla-de-pandala',
    guides: ['el-sauce-del-paseante', 'diselo-con-flores', 'inmunda-putrefaccion'],
  },
  {
    anchor: 'archipielago-de-valonia',
    guides: ['colonia-fuerte', 'en-la-boca-del-trankilobo', 'el-complot-de-los-poms'],
  },
  {
    anchor: 'sidimote',
    guides: ['puerta-negra-personal', 'hacerse-el-muerto', 'encender-la-mecha'],
  },
] as const
export type ZoneAnchor = (typeof WORLD_ZONES)[number]['anchor']
