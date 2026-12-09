
'use server'

import { redirect } from 'next/navigation'
import { ROUTES } from '@const/routes.js'
import { hasSession } from '@lib/admin-session.js'
import { getInternalHeaders } from '@lib/internal-headers.js'

/* Acciones de servidor de las reservas del panel ('use server'): el formulario las llama desde el navegador,
pero se ejecutan en el servidor. Como las de los cierres, cada una comprueba primero la sesión
(una acción se puede llamar como una dirección más) y después habla con la API con la clave interna */

/* Mensaje para la dueña si la API no responde o falla por algo inesperado */
const SAVE_ERROR = 'No se ha podido apuntar la reserva. Vuelve a intentarlo en un momento.'

/* Apunta una reserva hecha en persona o por teléfono (POST /api/admin/reservations).
Recibe { date, time, partySize, durationMinutes, name, phone, notes, confirm }. Puede devolver:
- { warnings }: la API avisa de algo (más gente que sitios, o un tramo cerrado) y no la ha guardado.
  El formulario los enseña y, si la dueña confirma, vuelve a llamar con confirm: true.
- { error }: un dato mal escrito (el mensaje de la API) o un fallo.
Si se guarda, lleva a la agenda de ese día, donde ya aparece la reserva.
redirect va fuera del try: Next lo hace lanzando un aviso especial que el catch no debe atrapar */
export const createOwnerReservation = async reservation => {
    if ( !( await hasSession() ) ) redirect( ROUTES.PANEL_LOGIN )

    try {
        const res = await fetch( `${ process.env.API_URL }/admin/reservations`, {
            method: 'POST',
            headers: { ...getInternalHeaders(), 'Content-Type': 'application/json' },
            body: JSON.stringify( reservation ),
            cache: 'no-store'
        })
        const body = await res.json().catch( () => null )

        if ( res.status === 409 && body?.data?.warnings ) return { warnings: body.data.warnings }
        if ( res.status === 400 && body?.message ) return { error: body.message }
        if ( !res.ok ) return { error: SAVE_ERROR }
    } catch {
        return { error: SAVE_ERROR }
    }

    redirect( `${ ROUTES.PANEL_AGENDA }?dia=${ encodeURIComponent( reservation.date ) }` )
}

/* Cancela una reserva desde la agenda (PATCH /api/admin/reservations/:id/cancel). Si es de la web,
la API manda al cliente su correo de cancelación. Recibe el id. Devuelve { ok: true } o { error } para la dueña.
El id viene del navegador: encodeURIComponent impide que cambie la dirección de la API */
export const cancelReservation = async id => {
    if ( !( await hasSession() ) ) redirect( ROUTES.PANEL_LOGIN )

    try {
        const res = await fetch( `${ process.env.API_URL }/admin/reservations/${ encodeURIComponent( String( id ) ) }/cancel`, {
            method: 'PATCH',
            headers: getInternalHeaders(),
            cache: 'no-store'
        })

        /* 404: ya no existía. Para la dueña el resultado es el mismo: deja de estar en la agenda */
        if ( !res.ok && res.status !== 404 ) return { error: 'No se ha podido cancelar la reserva. Vuelve a intentarlo en un momento.' }

        return { ok: true }
    } catch {
        return { error: 'No se ha podido cancelar la reserva. Vuelve a intentarlo en un momento.' }
    }
}

/* Cambia una reserva desde el panel (PATCH /api/admin/reservations/:id). Recibe el id y los mismos datos que al
apuntarla. Devuelve, como al apuntar, { warnings } o { error }; aquí el error también puede ser un 409 con mensaje
(una de la web sin mesa libre a esa hora, o una que ya está cancelada) o un 404 (ya no existe).
Si se guarda, lleva a la agenda del día nuevo. El id viene del navegador: encodeURIComponent impide que cambie la dirección */
export const changeReservation = async ( id, reservation ) => {
    if ( !( await hasSession() ) ) redirect( ROUTES.PANEL_LOGIN )

    const changeError = 'No se ha podido cambiar la reserva. Vuelve a intentarlo en un momento.'

    try {
        const res = await fetch( `${ process.env.API_URL }/admin/reservations/${ encodeURIComponent( String( id ) ) }`, {
            method: 'PATCH',
            headers: { ...getInternalHeaders(), 'Content-Type': 'application/json' },
            body: JSON.stringify( reservation ),
            cache: 'no-store'
        })
        const body = await res.json().catch( () => null )

        if ( res.status === 409 && body?.data?.warnings ) return { warnings: body.data.warnings }
        if ( [ 400, 404, 409 ].includes( res.status ) && body?.message ) return { error: body.message }
        if ( !res.ok ) return { error: changeError }
    } catch {
        return { error: changeError }
    }

    redirect( `${ ROUTES.PANEL_AGENDA }?dia=${ encodeURIComponent( reservation.date ) }` )
}
