
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ROUTES } from '@const/routes.js'
import { hasSession } from '@lib/admin-session.js'
import { OwnerReservationForm } from './owner-reservation-form.jsx'
import './panel.css'

/* Página para apuntar una reserva hecha en persona o por teléfono. Comprueba la sesión en el servidor
(sin ella, a la pantalla de entrar) y muestra el formulario por pasos, que funciona en el navegador.
searchParams trae el día de la dirección (?dia=AAAA-MM-DD): el formulario empieza con ese día puesto,
y el enlace de volver lleva a la agenda de ese mismo día */
export const PanelNewReservation = async ({ searchParams }) => {

    if ( !( await hasSession() ) ) redirect( ROUTES.PANEL_LOGIN )

    const { dia } = await searchParams
    const date = typeof dia === 'string' && /^\d{4}-\d{2}-\d{2}$/.test( dia ) ? dia : ''

    return (
        <section className="Container PanelClosures">
            <Link href={ date ? `${ ROUTES.PANEL_AGENDA }?dia=${ date }` : ROUTES.PANEL_AGENDA } className="PanelBack">← Volver a las reservas</Link>
            <OwnerReservationForm initialDate={date} />
        </section>
    )
}
