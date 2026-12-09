
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@components/button/button.jsx'
import { cancelReservation } from '@lib/reservation-actions.js'
import './panel.css'

/* Botón "Cancelar reserva" de cada tarjeta de la agenda, con confirmación antes (como "Quitar cierre"):
1. Primero solo se ve el botón.
2. Al pulsarlo, la pregunta "¿Cancelar la reserva de …?" y qué pasará con el cliente, con "Sí, cancelar" y "No".
   - De la web: le llega un correo avisándole (lo manda la API).
   - Apuntada en el mesón: no recibe correos, así que se le recuerda a la dueña que le avise ella.
3. Al confirmar, la acción la cancela en el servidor y la agenda se vuelve a pedir (router.refresh): la tarjeta desaparece.
Es de cliente porque cambia lo que se ve al pulsar */
export const CancelReservation = ({ id, name, source }) => {

    const router = useRouter()
    const [ isAsking, setIsAsking ] = useState( false )
    const [ isCancelling, setIsCancelling ] = useState( false )
    const [ error, setError ] = useState( '' )

    const cancel = async () => {
        setIsCancelling( true )
        setError( '' )

        const result = await cancelReservation( id )

        if ( result?.error ) {
            setError( result.error )
            setIsCancelling( false )
            return
        }

        router.refresh()
    }

    if ( !isAsking ) {
        return (
            <div className="RemoveClosure">
                <Button variant="ghost" onClick={ () => setIsAsking( true ) }>Cancelar reserva</Button>
            </div>
        )
    }

    return (
        <div className="RemoveClosure RemoveClosure--asking">
            <p className="RemoveClosure-question">¿Cancelar la reserva de {name}?</p>
            <p className="RemoveClosure-text">
                { source === 'owner' ? 'Acuérdate de avisarle tú: no recibe correos.' : 'Le llegará un correo avisándole.' }
            </p>
            { error && <p className="PanelLogin-error" role="alert">{error}</p> }
            <div className="RemoveClosure-actions">
                <Button onClick={cancel} disabled={isCancelling}>{ isCancelling ? 'Cancelando…' : 'Sí, cancelar' }</Button>
                <Button variant="ghost" onClick={ () => setIsAsking( false ) } disabled={isCancelling}>No</Button>
            </div>
        </div>
    )
}
