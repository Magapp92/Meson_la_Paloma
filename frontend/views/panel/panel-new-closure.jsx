
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ROUTES } from '@const/routes.js'
import { hasSession } from '@lib/admin-session.js'
import { ClosureForm } from './closure-form.jsx'
import './panel.css'

/* Página para crear un cierre. Comprueba la sesión en el servidor (sin ella, a la pantalla de entrar)
y muestra el formulario por pasos, que funciona en el navegador (closure-form.jsx) */
export const PanelNewClosure = async () => {

    if ( !( await hasSession() ) ) redirect( ROUTES.PANEL_LOGIN )

    return (
        <section className="Container PanelClosures">
            <Link href={ROUTES.PANEL_CLOSURES} className="PanelBack">← Volver a los días cerrados</Link>
            <ClosureForm />
        </section>
    )
}
