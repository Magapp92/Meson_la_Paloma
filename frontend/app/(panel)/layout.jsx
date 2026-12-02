
import Link from 'next/link'
import Image from 'next/image'
import { ROUTES } from '@const/routes.js'
import './panel-layout.css'

/* Todo el panel es privado: Google no debe guardar sus páginas ni seguir sus enlaces */
export const metadata = {
    robots: {
        index: false,
        follow: false
    }
}

/* Layout del panel de la dueña: una interfaz aparte y sencilla, como la de "Mi reserva".
Solo el logo arriba (lleva al inicio del panel), sin el menú ni el pie de la web pública.
No comprueba la sesión: eso lo hace cada página del panel, porque el layout no se vuelve a ejecutar
al pasar de una página a otra. Las etiquetas <html> y <body> las pone el layout raíz */
const PanelLayout = ({ children }) => {

    return (
        <div className="PanelLayout">
            {/* En la cabecera agrupamos el logo y el nombre del panel. La imagen lleva alt vacío porque el nombre va al lado */}
            <header className="PanelLayout-header">
                <div className="Container">
                    <Link href={ROUTES.PANEL} className="PanelLayout-logo" title="Ir al inicio del panel">
                        <Image className="PanelLayout-logoImg" src="/img/logo-meson.webp" alt="" width={48} height={48} loading="eager" />
                        <span className="PanelLayout-logoText">Admin</span>
                    </Link>
                </div>
            </header>
            {/* En el main va cada pantalla del panel */}
            <main className="PanelLayout-main">
                {children}
            </main>
        </div>
    )
}

export default PanelLayout
