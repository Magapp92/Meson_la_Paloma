
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ROUTES } from '@const/routes.js'
import { hasSession } from '@lib/admin-session.js'
import { getAgenda } from './panel-agenda.jsx'
import { OwnerReservationForm } from './owner-reservation-form.jsx'
import './panel.css'

/* Página para cambiar una reserva desde la agenda. Comprueba la sesión en el servidor (sin ella, a la pantalla de entrar).
searchParams trae el día y la reserva (?dia=AAAA-MM-DD&id=…): busca la reserva en la agenda de ese día y muestra el
formulario por pasos con sus datos ya puestos. Si no la encuentra (ya cancelada, o la dirección está mal), lo dice */
export const PanelEditReservation = async ({ searchParams }) => {

    if ( !( await hasSession() ) ) redirect( ROUTES.PANEL_LOGIN )

    const { dia, id } = await searchParams
    const date = typeof dia === 'string' && /^\d{4}-\d{2}-\d{2}$/.test( dia ) ? dia : ''
    const agenda = date ? await getAgenda( date ) : null
    const reservation = agenda?.reservations.find( item => item.id === id )

    return (
        <section className="Container PanelClosures">
            <Link href={ date ? `${ ROUTES.PANEL_AGENDA }?dia=${ date }` : ROUTES.PANEL_AGENDA } className="PanelBack">← Volver a las reservas</Link>
            { reservation
                ? <OwnerReservationForm reservation={{ ...reservation, date }} />
                : <p className="PanelPage-text">No se ha encontrado esa reserva. Puede que ya esté cancelada.</p>
            }
        </section>
    )
}
