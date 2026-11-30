
import { Header } from '@components/header/header.jsx'
import { Footer } from '@components/footer/footer.jsx'
import { MobileBar } from '@components/mobile-bar/mobile-bar.jsx'
import { SkipLink } from '@components/skip-link/skip-link.jsx'

/* Layout de la web pública: envuelve todas las páginas de la carpeta (site).
Los paréntesis hacen que la carpeta no forme parte de la dirección: /carta sigue siendo /carta.
El Header y el Footer van aquí para que salgan en todas estas páginas, encima y debajo de cada una,
y la barra del móvil, que se queda fija abajo.
Antes de todo va el enlace "Saltar al contenido", que lleva al div #contenido que envuelve cada página.
tabIndex -1 deja que ese div reciba el foco al saltar, sin ser una parada más del tabulador */
const SiteLayout = ({ children }) => {

    return (
        <>
            <SkipLink />
            <Header />
            <div id="contenido" className="SkipLink-target" tabIndex={-1}>
                {children}
            </div>
            <Footer />
            <MobileBar />
        </>
    )
}

export default SiteLayout
