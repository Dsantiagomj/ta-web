/* eslint-disable @next/next/no-img-element -- arte decorativo con tamaño fijo, sin el optimizador
   de Next (como la columna de arte de /entrar) */
import zo from './art/ontoral-zo-445.webp'
import templeWide from './art/santuario-1600.webp'
import temple from './art/santuario-800.webp'

/**
 * El santuario y Ontoral Zo, detrás de la cabecera. Lo pinta el servidor: importar una imagen en
 * una isla mete en su JavaScript la miniatura que Next le hace.
 */
export const TodayArt = () => (
  <>
    <div className="ax-today__land" aria-hidden="true">
      <img
        src={templeWide.src}
        srcSet={`${temple.src} 800w, ${templeWide.src} 1600w`}
        sizes="100vw"
        width={templeWide.width}
        height={templeWide.height}
        alt=""
        decoding="async"
      />
    </div>
    <img
      className="ax-today__zo"
      src={zo.src}
      width={zo.width}
      height={zo.height}
      alt=""
      aria-hidden="true"
      decoding="async"
    />
  </>
)
