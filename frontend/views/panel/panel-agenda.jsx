
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ROUTES } from '@const/routes.js'
import { Button } from '@components/button/button.jsx'
import { Icon } from '@components/icon/icon.jsx'
import { hasSession } from '@lib/admin-session.js'
import { getInternalHeaders } from '@lib/internal-headers.js'
import { describeClosure, toWords } from '@lib/closure-text.js'
import { CancelReservation } from './cancel-reservation.jsx'
import './panel.css'

/* La hora que separa las comidas de las cenas: las reservas de antes van a "Comidas" y las de después a "Cenas".
Así también entran las que la dueña apunte fuera de las horas de servicio (un desayuno, una merienda) */
const DINNER_FROM = '18:00'

/* Hoy en Madrid, 'AAAA-MM-DD' (el formato sueco, sv-SE, escribe las fechas así) */
const getToday = () => new Date().toLocaleDateString( 'sv-SE', { timeZone: 'Europe/Madrid' } )

/* El día de antes o de después de 'AAAA-MM-DD' (days: -1 o 1) */
const addDays = ( date, days ) => new Date( Date.parse( `${ date }T00:00:00Z` ) + days * 24 * 60 * 60 * 1000 ).toISOString().slice( 0, 10 )

/* La primera letra en mayúscula: 'sábado…' → 'Sábado…' */
const capitalize = text => text.charAt( 0 ).toUpperCase() + text.slice( 1 )

/* Cuánto dura una reserva, en palabras: 180 → '3 horas', 150 → '2 h 30 min', 45 → '45 minutos' */
const durationInWords = minutes => {
    const hours = Math.floor( minutes / 60 )
    const rest = minutes % 60

    if ( hours === 0 ) return `${ rest } minutos`
    if ( rest === 0 ) return hours === 1 ? '1 hora' : `${ hours } horas`

    return `${ hours } h ${ rest } min`
}

/* Minutos desde las 00:00 de una hora 'HH:MM': '13:30' → 810 */
const toMinutes = time => {
    const [ hours, minutes ] = time.split( ':' ).map( Number )

    return hours * 60 + minutes
}

/* Cuánta gente hay en el local en el momento con más gente de una tanda (comidas o cenas).
La gente solo sube cuando empieza una reserva, así que basta con mirar cada hora de empezar de la tanda y contar
todas las reservas del día que están en el local en ese momento (también las de la otra tanda, si una comida muy
larga llega a la cena) */
const getPeakPeople = ( groupReservations, dayReservations ) => Math.max( 0, ...groupReservations.map( reservation => {

    const moment = toMinutes( reservation.time )

    return dayReservations
        .filter( other => toMinutes( other.time ) <= moment && toMinutes( other.time ) + other.durationMinutes > moment )
        .reduce( ( total, other ) => total + other.partySize, 0 )
}))

/* Pide a la API la agenda de un día (GET /api/admin/reservations), con la clave interna.
cache 'no-store': se pide en cada visita, porque entran reservas nuevas. Si falla, null y la página muestra un aviso.
La usa también la página de cambiar una reserva (panel-edit-reservation.jsx) para buscar la reserva */
export const getAgenda = async date => {
    try {
        const res = await fetch( `${ process.env.API_URL }/admin/reservations?date=${ date }`, { headers: getInternalHeaders(), cache: 'no-store' })

        if ( !res.ok ) return null

        const { data } = await res.json()

        return data
    } catch {
        return null
    }
}

/* Una tanda de reservas (comidas o cenas): el título con cuántas personas suma, cuántos sitios quedan
(contando el momento con más gente) y una tarjeta por reserva.
- dayReservations: todas las del día, para contar bien el momento con más gente.
- capacity: el aforo (los sitios del local).
- date: el día, para el botón de cambiar cada reserva */
const AgendaGroup = ({ title, reservations, dayReservations, capacity, date }) => {

    const people = reservations.reduce( ( total, reservation ) => total + reservation.partySize, 0 )
    /* Los sitios que quedan en el momento con más gente: los que se pueden dar todavía en toda la tanda */
    const free = capacity - getPeakPeople( reservations, dayReservations )

    /* La frase de los sitios: "Quedan 30 sitios disponibles", "Queda 1 sitio disponible" o, si se pasa, cuánto */
    const freeText = free > 1 ? `Quedan ${ free } sitios disponibles`
        : free === 1 ? 'Queda 1 sitio disponible'
        : free === 0 ? 'No quedan sitios disponibles'
        : `No quedan sitios: hay ${ -free } ${ free === -1 ? 'persona' : 'personas' } más que sitios`

    return (
        <section className="PanelAgenda-group">
            <h2 className="PanelAgenda-groupTitle">{title} · { people === 1 ? '1 persona' : `${ people } personas` }</h2>
            {/* Responde a "¿cabe otro grupo?" de un vistazo. Si no quedan sitios, en rojo suave.
            Sin reservas en la tanda, quedan todos los sitios */}
            <p className={`PanelAgenda-peak ${ free <= 0 ? 'isOver' : '' }`}>{freeText}</p>

            { reservations.length === 0 && <p className="PanelAgenda-empty">No hay reservas.</p> }

            <ul className="PanelAgenda-list">
                { reservations.map( reservation =>
                    <li key={reservation.id} className="PanelReservation">
                        <p className="PanelReservation-main">
                            <span className="PanelReservation-time">{reservation.time}</span>
                            <span className="PanelReservation-name">{reservation.name}</span>
                        </p>
                        <p className="PanelReservation-detail">
                            { reservation.partySize === 1 ? '1 persona' : `${ reservation.partySize } personas` }
                            {/* La duración solo si no es la de siempre (1 h 30) */}
                            { reservation.durationMinutes !== 90 && ` · ${ durationInWords( reservation.durationMinutes ) }` }
                        </p>
                        {/* El teléfono es un enlace: en el móvil, al pulsarlo, llama. Con el icono de teléfono de la web, en crema */}
                        <a href={`tel:${ reservation.phone.replace( /\s/g, '' ) }`} className="PanelReservation-phone">
                            <span className="PanelReservation-phoneIcon"><Icon name="phone" /></span>
                            {reservation.phone}
                        </a>
                        { reservation.notes && <p className="PanelReservation-notes">«{reservation.notes}»</p> }
                        <p className="PanelReservation-source">{ reservation.source === 'owner' ? 'Apuntada en el mesón' : 'Reservada por la web' }</p>
                        {/* Cambiar y cancelar, uno al lado del otro */}
                        <div className="PanelReservation-actions">
                            <div className="RemoveClosure">
                                <Button href={`${ ROUTES.PANEL_EDIT_RESERVATION }?dia=${ date }&id=${ reservation.id }`} variant="ghost">Cambiar reserva</Button>
                            </div>
                            <CancelReservation id={reservation.id} name={reservation.name} source={reservation.source} />
                        </div>
                    </li>
                )}
            </ul>
        </section>
    )
}

/* Página de la agenda: las reservas de un día, separadas en comidas y cenas.
Arriba, el día en palabras con flechas para pasar al anterior y al siguiente, y "Volver a hoy" si se ha movido.
Si ese día hay algún cierre, se avisa encima de las reservas.
searchParams trae el día de la dirección (?dia=AAAA-MM-DD); si falta o está mal escrito, hoy */
export const PanelAgenda = async ({ searchParams }) => {

    if ( !( await hasSession() ) ) redirect( ROUTES.PANEL_LOGIN )

    const today = getToday()
    const { dia } = await searchParams
    const date = typeof dia === 'string' && /^\d{4}-\d{2}-\d{2}$/.test( dia ) && !isNaN( Date.parse( dia ) ) ? dia : today

    const agenda = await getAgenda( date )
    const lunches = agenda?.reservations.filter( reservation => reservation.time < DINNER_FROM ) ?? []
    const dinners = agenda?.reservations.filter( reservation => reservation.time >= DINNER_FROM ) ?? []

    return (
        <section className="Container PanelAgenda">
            <Link href={ROUTES.PANEL} className="PanelBack">← Volver</Link>
            <h1 className="PanelPage-title">Reservas</h1>

            {/* El día y las flechas para cambiar de día */}
            <nav className="PanelAgenda-day" aria-label="Cambiar de día">
                <div className="PanelAgenda-arrows">
                    <Button href={`${ ROUTES.PANEL_AGENDA }?dia=${ addDays( date, -1 ) }`} variant="ghost">← Anterior</Button>
                    <Button href={`${ ROUTES.PANEL_AGENDA }?dia=${ addDays( date, 1 ) }`} variant="ghost">Siguiente →</Button>
                </div>
                <p className="PanelAgenda-date">{ date === today ? `Hoy, ${ toWords( date ) }` : capitalize( toWords( date ) ) }</p>
                { date !== today && <Link href={ROUTES.PANEL_AGENDA} className="PanelAgenda-today">Volver a hoy</Link> }
            </nav>

            {/* Apuntar una reserva en persona o por teléfono, con el día que se está viendo ya puesto */}
            <div className="PanelAgenda-new">
                <Button href={`${ ROUTES.PANEL_NEW_RESERVATION }?dia=${ date }`}>Apuntar una reserva</Button>
            </div>

            { agenda === null &&
                <p className="PanelPage-text">No se han podido cargar las reservas. Vuelve a intentarlo en un momento.</p>
            }

            {/* Si ese día hay algún cierre, un aviso encima de las reservas */}
            { agenda?.blocks.map( block => {

                const { when, hours } = describeClosure( block )

                return (
                    <div key={`${ block.start }-${ block.end }`} className="PanelAgenda-closed">
                        <p className="PanelAgenda-closedTitle">⚠ Cerrado: {hours}</p>
                        <p>{when}{ block.reason && ` · «${ block.reason }»` }</p>
                    </div>
                )
            })}

            { agenda &&
                <>
                    <AgendaGroup title="Comidas" reservations={lunches} dayReservations={agenda.reservations} capacity={agenda.capacity} date={date} />
                    <AgendaGroup title="Cenas" reservations={dinners} dayReservations={agenda.reservations} capacity={agenda.capacity} date={date} />
                </>
            }
        </section>
    )
}
