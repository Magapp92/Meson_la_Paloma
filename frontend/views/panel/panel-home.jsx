
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ROUTES } from '@const/routes.js'
import { hasSession } from '@lib/admin-session.js'
import { Button } from '@components/button/button.jsx'
import { logout } from '@lib/admin-actions.js'
import './panel.css'

/* Página principal del panel. Lo primero es comprobar la sesión: sin ella, a la pantalla de entrar.
Esta comprobación tiene que estar en cada página y en cada acción del panel, no solo en el layout,
porque el layout no se vuelve a ejecutar al pasar de una página del panel a otra.
Cada sección del panel es un botón grande, a todo el ancho, con su nombre y una frase que dice para qué sirve.
Están las reservas (la agenda de cada día) y los días cerrados */
export const PanelHome = async () => {

    if ( !( await hasSession() ) ) redirect( ROUTES.PANEL_LOGIN )

    return (
        <section className="Container PanelHome">
            <h1 className="PanelPage-title">Panel del mesón</h1>
            <p className="PanelPage-text">¿Qué quieres hacer?</p>
            {/* Las reservas van primero: es lo que la dueña mirará cada día */}
            <Link href={ROUTES.PANEL_AGENDA} className="PanelTile">
                <span className="PanelTile-title">Reservas</span>
                <span className="PanelTile-text">Ver las reservas de cada día y llamar a los clientes</span>
            </Link>
            <Link href={ROUTES.PANEL_CLOSURES} className="PanelTile">
                <span className="PanelTile-title">Días cerrados</span>
                <span className="PanelTile-text">Vacaciones, eventos y horas sin reservas por la web</span>
            </Link>
            {/* Salir es un formulario que llama a la acción logout: funciona aunque el JavaScript aún no haya cargado */}
            <form action={logout}>
                <Button type="submit" variant="ghost">Salir</Button>
            </form>
        </section>
    )
}
