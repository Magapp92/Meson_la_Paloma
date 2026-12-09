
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

/* Guarda un cierre (POST /api/admin/blocks) y vuelve a la lista de días cerrados, donde ya aparece.
Recibe { start, end, reason } con la forma de la API. Si la API no lo acepta o no responde, devuelve { error }
con un mensaje para la dueña y el formulario se queda donde está.
redirect va fuera del try: Next lo hace lanzando un aviso especial que el catch no debe atrapar */
export const createClosure = async ({ start, end, reason }) => {
    if ( !( await hasSession() ) ) redirect( ROUTES.PANEL_LOGIN )

    try {
        const res = await fetch( `${ process.env.API_URL }/admin/blocks`, {
            method: 'POST',
            headers: { ...getInternalHeaders(), 'Content-Type': 'application/json' },
            body: JSON.stringify({ start, end, reason }),
            cache: 'no-store'
        })

        if ( !res.ok ) return { error: 'No se ha podido guardar el cierre. Vuelve a intentarlo en un momento.' }
    } catch {
        return { error: 'No se ha podido guardar el cierre. Vuelve a intentarlo en un momento.' }
    }

    redirect( ROUTES.PANEL_CLOSURES )
}

/* Quita un cierre (DELETE /api/admin/blocks/:id): la web vuelve a aceptar reservas en esas fechas.
Recibe el id del cierre. Devuelve { ok: true } o { error } con un mensaje para la dueña.
El id viene del navegador: encodeURIComponent impide que cambie la dirección de la API */
export const deleteClosure = async id => {
    if ( !( await hasSession() ) ) redirect( ROUTES.PANEL_LOGIN )

    try {
        const res = await fetch( `${ process.env.API_URL }/admin/blocks/${ encodeURIComponent( String( id ) ) }`, {
            method: 'DELETE',
            headers: getInternalHeaders(),
            cache: 'no-store'
        })

        /* 404: ya no existía (por ejemplo, se quitó desde otra pestaña). Para la dueña el resultado es el mismo */
        if ( !res.ok && res.status !== 404 ) return { error: 'No se ha podido quitar el cierre. Vuelve a intentarlo en otro momento.' }

        return { ok: true }
    } catch {
        return { error: 'No se ha podido quitar el cierre. Vuelve a intentarlo en otro momento.' }
    }
}
