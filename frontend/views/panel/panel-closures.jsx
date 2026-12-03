
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ROUTES } from '@const/routes.js'
import { hasSession } from '@lib/admin-session.js'
import { getInternalHeaders } from '@lib/internal-headers.js'
import './panel.css'

/* Pide a la API los cierres que aún no han terminado (GET /api/admin/blocks), con la clave interna.
cache 'no-store': se piden en cada visita, porque la dueña acaba de crear o quitar alguno.
Si la API no responde o contesta con error, devuelve null y la página muestra un aviso */
const getClosures = async () => {
    try {
        const res = await fetch( `${ process.env.API_URL }/admin/blocks`, { headers: getInternalHeaders(), cache: 'no-store' })

        if ( !res.ok ) return null

        const { data } = await res.json()

        return data
    } catch {
        return null
    }
}

/* Un día 'AAAA-MM-DD' escrito en palabras: 'sábado 14 de noviembre'.
Se lee en UTC solo como fecha, para que la zona horaria del servidor no cambie el día */
const toWords = date => new Intl.DateTimeFormat( 'es-ES', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' } )
    .format( new Date( `${ date }T00:00:00Z` ) )

/* El día anterior a 'AAAA-MM-DD' */
const previousDay = date => new Date( Date.parse( `${ date }T00:00:00Z` ) - 24 * 60 * 60 * 1000 ).toISOString().slice( 0, 10 )

/* La primera letra en mayúscula: 'sábado…' → 'Sábado…' */
const capitalize = text => text.charAt( 0 ).toUpperCase() + text.slice( 1 )

/* Cómo se lee un cierre en la tarjeta: { when, hours }, dos líneas en palabras, sin fechas técnicas.
El final del cierre es el primer momento en que se vuelve a abrir (ver API/models/schemas.js):
- Días completos (empieza y acaba a las 00:00): el último día cerrado es el anterior al final.
  'Del jueves 10 de agosto al martes 25 de agosto' + 'Todo el día', o un solo día + 'Todo el día'.
- Unas horas de un mismo día: 'Sábado 14 de noviembre' + 'De 17:00 a 23:00'.
- Cualquier otro caso: 'Desde el sábado 14 de noviembre a las 17:00' + 'hasta el domingo 15 de noviembre a las 12:00' */
const describeClosure = ({ start, end }) => {
    const [ startDate, startTime ] = start.split( ' ' )
    const [ endDate, endTime ] = end.split( ' ' )

    if ( startTime === '00:00' && endTime === '00:00' ) {
        const lastDate = previousDay( endDate )
        const when = lastDate === startDate
            ? capitalize( toWords( startDate ) )
            : `Del ${ toWords( startDate ) } al ${ toWords( lastDate ) }`

        return { when, hours: 'Todo el día' }
    }

    if ( startDate === endDate ) {
        return { when: capitalize( toWords( startDate ) ), hours: `De ${ startTime } a ${ endTime }` }
    }

    return {
        when: `Desde el ${ toWords( startDate ) } a las ${ startTime }`,
        hours: `hasta el ${ toWords( endDate ) } a las ${ endTime }`
    }
}

/* Página de los cierres del panel: la lista de días y horas cerrados, cada uno en una tarjeta grande.
Lo primero es comprobar la sesión: sin ella, a la pantalla de entrar */
export const PanelClosures = async () => {

    if ( !( await hasSession() ) ) redirect( ROUTES.PANEL_LOGIN )

    const closures = await getClosures()

    return (
        <section className="Container PanelClosures">
            <Link href={ROUTES.PANEL} className="PanelBack">← Volver</Link>
            <h1 className="PanelPage-title">Días cerrados</h1>

            {/* Si la API no responde, un aviso en palabras sencillas */}
            { closures === null &&
                <p className="PanelPage-text">No se han podido cargar los cierres. Vuelve a intentarlo en un momento.</p>
            }

            { closures?.length === 0 &&
                <p className="PanelPage-text">No hay ningún día ni ninguna hora cerrados. Las reservas por la web están abiertas.</p>
            }

            {/* Cada cierre en su tarjeta: cuándo, las horas y, si lo tiene, el motivo */}
            { closures?.length > 0 &&
                <ul className="PanelClosures-list">
                    { closures.map( closure => {

                        const { when, hours } = describeClosure( closure )

                        return (
                            <li key={closure.id} className="PanelClosure">
                                <p className="PanelClosure-when">{when}</p>
                                <p className="PanelClosure-hours">{hours}</p>
                                { closure.reason && <p className="PanelClosure-reason">«{closure.reason}»</p> }
                            </li>
                        )
                    })}
                </ul>
            }
        </section>
    )
}
