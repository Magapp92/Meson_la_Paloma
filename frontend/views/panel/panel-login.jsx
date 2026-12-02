
import { redirect } from 'next/navigation'
import { ROUTES } from '@const/routes.js'
import { hasSession } from '@lib/admin-session.js'
import { LoginForm } from './login-form.jsx'
import './panel.css'

/* Pantalla para entrar en el panel. Si la dueña ya tiene la sesión abierta, la lleva directa al panel */
export const PanelLogin = async () => {

    if ( await hasSession() ) redirect( ROUTES.PANEL )

    return (
        <section className="Container PanelLogin">
            <h1 className="PanelPage-title">Panel del mesón</h1>
            <p className="PanelPage-text">Entra con tu correo y tu contraseña.</p>
            <LoginForm />
        </section>
    )
}
