
import { redirect } from 'next/navigation'
import { ROUTES } from '@const/routes.js'
import { hasSession } from '@lib/admin-session.js'
import { Button } from '@components/button/button.jsx'
import { logout } from '@lib/admin-actions.js'
import './panel.css'

/* Página principal del panel. Lo primero es comprobar la sesión: sin ella, a la pantalla de entrar.
Esta comprobación tiene que estar en cada página y en cada acción del panel, no solo en el layout,
porque el layout no se vuelve a ejecutar al pasar de una página del panel a otra.
De momento solo saluda y deja salir: la agenda y los bloqueos llegan en los pasos siguientes */
export const PanelHome = async () => {

    if ( !( await hasSession() ) ) redirect( ROUTES.PANEL_LOGIN )

    return (
        <section className="Container PanelHome">
            <h1 className="PanelPage-title">Panel del mesón</h1>
            <p className="PanelPage-text">Aquí verás la agenda de reservas y podrás cerrar días y horas. Lo vamos añadiendo paso a paso.</p>
            {/* Salir es un formulario que llama a la acción logout: funciona aunque el JavaScript aún no haya cargado */}
            <form action={logout}>
                <Button type="submit" variant="ghost">Salir</Button>
            </form>
        </section>
    )
}
