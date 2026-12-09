
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@components/button/button.jsx'
import { deleteClosure } from '@lib/closure-actions.js'
import './panel.css'

/* Botón "Quitar cierre" de cada tarjeta, con confirmación antes de quitarlo:
1. Primero solo se ve el botón.
2. Al pulsarlo, la pregunta "¿Quitar este cierre?" con lo que pasará, y dos botones: "Sí, quitar" y "No".
3. Al confirmar, la acción deleteClosure lo quita en el servidor y la lista se vuelve a pedir (router.refresh),
   así la tarjeta desaparece sin recargar toda la página.
Es de cliente porque cambia lo que se ve al pulsar */
export const RemoveClosure = ({ id }) => {

    const router = useRouter()
    const [ isAsking, setIsAsking ] = useState( false )
    const [ isRemoving, setIsRemoving ] = useState( false )
    const [ error, setError ] = useState( '' )

    const remove = async () => {
        setIsRemoving( true )
        setError( '' )

        const result = await deleteClosure( id )

        if ( result?.error ) {
            setError( result.error )
            setIsRemoving( false )
            return
        }

        router.refresh()
    }

    if ( !isAsking ) {
        return (
            <div className="RemoveClosure">
                <Button variant="ghost" onClick={ () => setIsAsking( true ) }>Quitar cierre</Button>
            </div>
        )
    }

    return (
        <div className="RemoveClosure RemoveClosure--asking">
            <p className="RemoveClosure-question">¿Quitar este cierre?</p>
            <p className="RemoveClosure-text">Se podrá volver a reservar por la web en esas fechas.</p>
            { error && <p className="PanelLogin-error" role="alert">{error}</p> }
            <div className="RemoveClosure-actions">
                <Button onClick={remove} disabled={isRemoving}>{ isRemoving ? 'Quitando…' : 'Sí, quitar' }</Button>
                <Button variant="ghost" onClick={ () => setIsAsking( false ) } disabled={isRemoving}>No</Button>
            </div>
        </div>
    )
}
