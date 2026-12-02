
'use client'

import { useActionState } from 'react'
import { Button } from '@components/button/button.jsx'
import { login } from '@lib/admin-actions.js'
import './panel.css'

/* Formulario para entrar en el panel. Es de cliente porque muestra el error y el botón "Entrando…" sin recargar.
useActionState llama a la acción login (que se ejecuta en el servidor) y guarda lo que devuelve:
si falla, { error, email }; si acierta, la acción lleva al panel y aquí ya no vuelve nada.
Después de enviar, React vacía el formulario: el correo vuelve a aparecer porque su defaultValue es el que devolvió la acción.
autoComplete ayuda al gestor de contraseñas del navegador a recordar el correo y la contraseña */
export const LoginForm = () => {

    const [ state, formAction, isPending ] = useActionState( login, { error: null, email: '' } )

    return (
        <form className="PanelLogin-form" action={formAction}>
            <label className="PanelField">
                <span className="PanelField-label">Correo</span>
                <input className="PanelField-input" type="email" name="email" autoComplete="username" defaultValue={state.email} required />
            </label>
            <label className="PanelField">
                <span className="PanelField-label">Contraseña</span>
                <input className="PanelField-input" type="password" name="password" autoComplete="current-password" required />
            </label>
            {/* El error se anuncia al lector de pantalla en cuanto aparece (role alert) */}
            { state.error && <p className="PanelLogin-error" role="alert">{state.error}</p> }
            <Button type="submit" disabled={isPending}>
                { isPending ? 'Entrando…' : 'Entrar' }
            </Button>
        </form>
    )
}
