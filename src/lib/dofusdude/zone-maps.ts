// Los mapas de cada subzona, de la tabla de mapas de una versión de dofusdude: de ellos sale el
// mapa cuyo render es el fondo de la zona (src/lib/zones/background.ts).
import type { ZoneMap } from '../zones/background'
import { gameRows } from './game-rows'
import type { DofusdudeClient } from './release'

// El bit de m_flags de un mapa de exterior. No está documentado: con él, pickBackgroundMap elige
// los 217 fondos que había en producción el 2026-12-27; con cualquier otro bit fallan 13 o más.
const OUTDOOR_FLAG = 1 << 21

/**
 * Los mapas de todas las subzonas, por el ID del juego de la subzona. Van por ID, el orden en que
 * se eligieron los fondos que ya hay: en una mazmorra todos están en [0,0] y gana el primero.
 */
export async function zoneMaps(client: DofusdudeClient): Promise<Map<number, ZoneMap[]>> {
  const file = await client.file(await client.latestVersion(), 'maps_information')
  const fields = ['id', 'posX', 'posY', 'subAreaId', 'worldMap', 'm_flags']
  const zones = new Map<number, ZoneMap[]>()
  for (const row of gameRows('maps_information', file, fields)) {
    const map: ZoneMap = {
      id: row.id,
      posX: row.posX,
      posY: row.posY,
      worldMap: row.worldMap,
      outdoor: (row.m_flags & OUTDOOR_FLAG) !== 0,
    }
    zones.set(row.subAreaId, [...(zones.get(row.subAreaId) ?? []), map])
  }
  for (const maps of zones.values()) maps.sort((a, b) => a.id - b.id)
  return zones
}
