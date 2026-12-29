import zoNarrow from './art/ontoral-zo-240.avif'
import zoWide from './art/ontoral-zo-445.avif'
import zo from './art/ontoral-zo-445.webp'
import templeWideAvif from './art/santuario-1600.avif'
import templeWide from './art/santuario-1600.webp'
import templeAvif from './art/santuario-800.avif'
import temple from './art/santuario-800.webp'

/**
 * El santuario y Ontoral Zo, detrás de la cabecera. Lo pinta el servidor: importar una imagen en
 * una isla mete en su JavaScript la miniatura que Next le hace. El santuario es la imagen principal
 * de la página (LCP): se pide la primera.
 */
export const TodayArt = () => (
  <>
    <div className="ax-today__land" aria-hidden="true">
      <picture>
        <source
          type="image/avif"
          srcSet={`${templeAvif.src} 800w, ${templeWideAvif.src} 1600w`}
          sizes="100vw"
        />
        <img
          src={templeWide.src}
          srcSet={`${temple.src} 800w, ${templeWide.src} 1600w`}
          sizes="100vw"
          width={templeWide.width}
          height={templeWide.height}
          alt=""
          decoding="async"
          fetchPriority="high"
        />
      </picture>
    </div>
    <picture>
      {/* Los anchos que le da su alto en almanax.css: 13rem en el móvil, 24rem en la tableta. */}
      <source
        type="image/avif"
        srcSet={`${zoNarrow.src} 240w, ${zoWide.src} 445w`}
        sizes="(width < 48rem) 8rem, (width < 64rem) 15rem, 25rem"
      />
      <img
        className="ax-today__zo"
        src={zo.src}
        width={zo.width}
        height={zo.height}
        alt=""
        aria-hidden="true"
        decoding="async"
      />
    </picture>
  </>
)
