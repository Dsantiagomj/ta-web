// Las paradas de la checklist de progresión que el texto dice pero que no se pueden casar solas
// con un objetivo de la misión, porque nombran algo que el objetivo no lleva (una zona, un botín,
// un paso a medias). Cada una va por la clave del paso (su `key` en
// docs/research/checklist-progresion-numeracion.json), la misión por su ID de DofusDB y el
// objetivo por su índice en los objetivos de la misión (el primero sin hacer). `objective: null`
// hace la misión entera en ese paso. El resto de paradas sale del texto (progression-anchors.ts).
export interface ProgressionStop {
  step: number
  quest: number
  objective: number | null
  /** Lo que dice el texto y el objetivo que le toca, para quien lo revise. */
  why: string
}

export const PROGRESSION_STOPS: ProgressionStop[] = [
  {
    step: 120,
    quest: 1774,
    objective: 3,
    why: '«Pájaro de mal agüero» pide la Biblioteca del Maestro Cuerbok: «Recoge tres maderas de cuerbok»',
  },
  {
    step: 137,
    quest: 1527,
    objective: 5,
    why: '«Cómo perder la pluma»: los huevos que pide Meriana salen en la Pajarera de Thor Pestruz',
  },
  {
    step: 193,
    quest: 333,
    objective: 6,
    why: '«La triquiñuela del cuerno» para delante de la grasa de Kanígrula: «Consigue grasa mamaria de kanig»',
  },
  {
    step: 298,
    quest: 2488,
    objective: 14,
    why: '«¿Quién nos protege del protector?» con los sigilos: «Vuelve a forjar el menologium»',
  },
  {
    step: 82,
    quest: 1872,
    objective: 6,
    why: '«Encender la mecha» pide la Guarida del Maxilubo: la parada de Torre, «Hasta tener que pasar Maxilubo»',
  },
  {
    step: 178,
    quest: 559,
    objective: 0,
    why: '«Poner su granito de sal» hasta farmear 40 piratas: la parada de Torre en el Dofus de los Hielos',
  },
  {
    step: 243,
    quest: 1559,
    objective: 4,
    why: '«El coleccionista de sombras» hasta el botín de la zona de Sombra: el disfraz de obscuranti',
  },
  {
    step: 257,
    quest: 2200,
    objective: 21,
    why: '«De la mano» hasta poder entrar en la taberna: la parada de Torre',
  },
  {
    step: 257,
    quest: 2204,
    objective: 7,
    why: '«Tinta espectacular» hasta el botín de la zona de papel: la parada de Torre',
  },
  {
    step: 260,
    quest: 2407,
    objective: 16,
    why: '«La última muralla» hasta el botín en la zona de tinta y papel: la parada de Torre',
  },
  {
    step: 168,
    quest: 591,
    objective: 4,
    why: '«Los cazadores» hasta la Excavación de Morsagüino Real: la parada de Torre, «Registra la caverna»',
  },
  {
    step: 192,
    quest: 302,
    objective: 0,
    why: '«Objetivo: Bandana» pide la Guarida de Sfinter Cell: la parada de Torre',
  },
  {
    step: 270,
    quest: 1326,
    objective: 20,
    why: '«Frío... caliente... ¡que te quemas!» hasta el botín de Mizz Frizz, Sylargh y Klim: la parada de Torre antes de Nileza',
  },
  {
    step: 283,
    quest: 1491,
    objective: 0,
    why: '«Muestreo» hasta el botín de la zona del Rey Nidas: la parada de Torre',
  },
  {
    step: 291,
    quest: 1952,
    objective: 1,
    why: '«El héroe de las plantas contra los mediomuertos» hasta la zona de Ilyzaelle: las cenizas de quemaalmas',
  },
]
