import { takeWay } from './come-back'
import { boardWay, type WayBack } from './way-back'

export { buttonAt, comeBack, SIDE } from './come-back'

/** La vuelta del tablero al paso o a la guía, si esta visita lo es. Solo vale una vez. */
export const takeBoardWay = (restored = false): WayBack | null => takeWay(boardWay, restored)
