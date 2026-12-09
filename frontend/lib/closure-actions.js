
'use server'

import { redirect } from 'next/navigation'
import { ROUTES } from '@const/routes.js'
import { hasSession } from '@lib/admin-session.js'
import { getInternalHeaders } from '@lib/internal-headers.js'

/* Acciones de servidor de los cierres ('use server'): el formulario del panel las llama desde el navegador,
pero se ejecutan en el servidor. Cada una comprueba primero la sesión: una acción de servidor se puede llamar
como una dirección más, así que no basta con que la página la compruebe. Después habla con la API con la clave interna */

/* Las reservas confirmadas que caerían dentro de un cierre, antes de crearlo (GET /api/admin/blocks/affected).
Recibe { start, end } con la forma de la API ('AAAA-MM-DD HH:MM').
Devuelve { reservations } con la lista (vacía si no hay ninguna) o { error } con un mensaje para la dueña */
export const checkClosure = async ({ start, end }) => {
    if ( !( await hasSession() ) ) redirect( ROUTES.PANEL_LOGIN )

    try {
        const query = new URLSearchParams({ start, end })
        const res = await fetch( `${ process.env.API_URL }/admin/blocks/affected?${ query }`, { headers: getInternalHeaders(), cache: 'no-store' })

        if ( !res.ok ) return { error: 'No se han podido comprobar las reservas de esos días. Vuelve a intentarlo en un momento.' }

        const { data } = await res.json()

        return { reservations: data }
    } catch {
        return { error: 'No se han podido comprobar las reservas de esos días. Vuelve a intentarlo en un momento.' }
    }
}
