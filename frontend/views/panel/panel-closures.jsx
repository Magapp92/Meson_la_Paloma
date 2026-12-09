
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ROUTES } from '@const/routes.js'
import { Button } from '@components/button/button.jsx'
import { hasSession } from '@lib/admin-session.js'
import { getInternalHeaders } from '@lib/internal-headers.js'
import { describeClosure } from '@lib/closure-text.js'
import { RemoveClosure } from './remove-closure.jsx'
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

/* Página de los cierres del panel: la lista de días y horas cerrados, cada uno en una tarjeta grande.
Cada cierre se escribe en palabras con describeClosure (lib/closure-text.js).
Lo primero es comprobar la sesión: sin ella, a la pantalla de entrar */
export const PanelClosures = async () => {

    if ( !( await hasSession() ) ) redirect( ROUTES.PANEL_LOGIN )

    const closures = await getClosures()

    return (
        <section className="Container PanelClosures">
            <Link href={ROUTES.PANEL} className="PanelBack">← Volver</Link>
            <h1 className="PanelPage-title">Días cerrados</h1>

            {/* El botón para crear un cierre, grande y arriba, antes de la lista */}
            <div className="PanelClosures-new">
                <Button href={ROUTES.PANEL_NEW_CLOSURE}>+ Cerrar días u horas</Button>
            </div>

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
                                <RemoveClosure id={closure.id} />
                            </li>
                        )
                    })}
                </ul>
            }
        </section>
    )
}
