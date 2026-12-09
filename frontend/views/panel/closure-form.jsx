
'use client'

import { useState } from 'react'
import { Button } from '@components/button/button.jsx'
import { Icon } from '@components/icon/icon.jsx'
import { describeClosure, toWords } from '@lib/closure-text.js'
import { checkClosure, createClosure } from '@lib/closure-actions.js'
import './panel.css'

/* El día de hoy en Madrid, 'AAAA-MM-DD' (el formato sueco, sv-SE, escribe las fechas así) */
const getToday = () => new Date().toLocaleDateString( 'sv-SE', { timeZone: 'Europe/Madrid' } )

/* El día siguiente a 'AAAA-MM-DD' */
const nextDay = date => new Date( Date.parse( `${ date }T00:00:00Z` ) + 24 * 60 * 60 * 1000 ).toISOString().slice( 0, 10 )

/* Formulario para crear un cierre, por pasos, con muy poco en cada pantalla:
1. type: ¿qué quieres cerrar? Días completos o unas horas de un día.
2. days / hours: solo los campos de esa opción y el motivo (opcional).
3. review: el cierre escrito en palabras para comprobarlo y, debajo, las reservas que caen dentro,
   para que la dueña pueda llamar a esos clientes (el cierre no las cancela). "Sí, cerrar" lo guarda.
Es de cliente porque cambia de pantalla sin recargar */
export const ClosureForm = () => {

    const [ step, setStep ] = useState( 'type' )
    const [ fields, setFields ] = useState({ firstDay: '', lastDay: '', day: '', from: '', to: '', reason: '' })
    const [ error, setError ] = useState( '' )
    const [ closure, setClosure ] = useState( null )
    /* Lo que responde la comprobación de reservas: null mientras se comprueba, y luego { reservations } o { error } */
    const [ check, setCheck ] = useState( null )
    /* Mientras se guarda (el botón dice "Guardando…" y no se puede pulsar otra vez) y el error al guardar, si lo hay */
    const [ isSaving, setIsSaving ] = useState( false )
    const [ saveError, setSaveError ] = useState( '' )

    const today = getToday()

    /* Cada campo cambia su propiedad, y al escribir se quita el error */
    const changeField = event => {
        setFields({ ...fields, [ event.target.name ]: event.target.value })
        setError( '' )
    }

    /* Pasa a la pantalla de esa opción, sin errores de antes */
    const chooseType = type => {
        setStep( type )
        setError( '' )
    }

    /* Siguiente: comprueba los campos, monta el cierre con la forma de la API, pasa al resumen
    y pide (en el servidor, con checkClosure) las reservas que caerían dentro.
    El final del cierre es el primer momento en que se vuelve a abrir: con días completos, las 00:00 del día
    siguiente al último día cerrado */
    const goToReview = async event => {
        event.preventDefault()

        let newClosure

        if ( step === 'days' ) {
            if ( !fields.firstDay || !fields.lastDay ) return setError( 'Elige el primer y el último día' )
            if ( fields.lastDay < fields.firstDay ) return setError( 'El último día no puede ser antes del primero' )

            newClosure = { start: `${ fields.firstDay } 00:00`, end: `${ nextDay( fields.lastDay ) } 00:00`, reason: fields.reason.trim() }
        } else {
            if ( !fields.day || !fields.from || !fields.to ) return setError( 'Elige el día y las dos horas' )
            if ( fields.to <= fields.from ) return setError( 'La hora de abrir tiene que ser después de la de cerrar' )

            newClosure = { start: `${ fields.day } ${ fields.from }`, end: `${ fields.day } ${ fields.to }`, reason: fields.reason.trim() }
        }

        setClosure( newClosure )
        setCheck( null )
        setSaveError( '' )
        setStep( 'review' )
        setCheck( await checkClosure( newClosure ) )
    }

    /* Sí, cerrar: guarda el cierre en el servidor. Si sale bien, la acción lleva a la lista de días cerrados
    y aquí ya no vuelve nada; si falla, devuelve { error } y se muestra debajo */
    const saveClosure = async () => {
        setIsSaving( true )
        setSaveError( '' )

        const result = await createClosure( closure )

        if ( result?.error ) {
            setSaveError( result.error )
            setIsSaving( false )
        }
    }

    /* 1. ¿Qué quieres cerrar? Dos botones grandes */
    if ( step === 'type' ) {
        return (
            <div className="ClosureForm">
                <h1 className="PanelPage-title">¿Qué quieres cerrar?</h1>
                <button type="button" className="PanelTile" onClick={ () => chooseType( 'days' ) }>
                    <span className="PanelTile-title">Cerrar días completos</span>
                    <span className="PanelTile-text">Vacaciones, festivos, días sin abrir</span>
                </button>
                <button type="button" className="PanelTile" onClick={ () => chooseType( 'hours' ) }>
                    <span className="PanelTile-title">Cerrar horas de un día</span>
                    <span className="PanelTile-text">Un evento, una tarde, una comida de grupo</span>
                </button>
            </div>
        )
    }

    /* 3. El resumen en palabras */
    if ( step === 'review' ) {
        const { when, hours } = describeClosure( closure )

        return (
            <div className="ClosureForm">
                <h1 className="PanelPage-title">¿Lo cierro así?</h1>
                <div className="PanelClosure">
                    <p className="PanelClosure-when">{when}</p>
                    <p className="PanelClosure-hours">{hours}</p>
                    { closure.reason && <p className="PanelClosure-reason">«{closure.reason}»</p> }
                </div>

                {/* Las reservas que caen dentro: mientras se comprueban, un aviso; luego la lista o "ninguna".
                aria-live hace que el lector de pantalla lea el resultado cuando aparece */}
                <div aria-live="polite">
                    { check === null && <p className="PanelPage-text">Comprobando si hay reservas…</p> }

                    { check?.error && <p className="PanelLogin-error" role="alert">{check.error}</p> }

                    { check?.reservations?.length === 0 &&
                        <p className="ClosureForm-ok">✓ No hay ninguna reserva en ese tiempo.</p>
                    }

                    { check?.reservations?.length > 0 &&
                        <div className="ClosureForm-warning">
                            <p className="ClosureForm-warningTitle">
                                ⚠ { check.reservations.length === 1 ? 'Hay 1 reserva' : `Hay ${ check.reservations.length } reservas` } en ese tiempo
                            </p>
                            <p className="ClosureForm-warningText">El cierre no las cancela. Llama a estos clientes para avisarles:</p>
                            <ul className="ClosureForm-warningList">
                                { check.reservations.map( reservation =>
                                    <li key={`${ reservation.date }-${ reservation.time }-${ reservation.phone }`} className="ClosureForm-reservation">
                                        <span className="ClosureForm-reservationName">{reservation.name}</span>
                                        <span>{ toWords( reservation.date ) }, a las { reservation.time } · { reservation.partySize } personas</span>
                                        {/* El teléfono es un enlace: en el móvil, al pulsarlo, llama. Con el icono de teléfono de la web, en crema */}
                                        <a href={`tel:${ reservation.phone.replace( /\s/g, '' ) }`} className="ClosureForm-phone">
                                            <span className="PanelReservation-phoneIcon"><Icon name="phone" /></span>
                                            { reservation.phone }
                                        </a>
                                    </li>
                                )}
                            </ul>
                        </div>
                    }
                </div>

                { saveError && <p className="PanelLogin-error" role="alert">{saveError}</p> }

                {/* "Sí, cerrar" espera a que termine la comprobación de reservas, para que la dueña las vea antes */}
                <div className="ClosureForm-actions">
                    <Button onClick={saveClosure} disabled={ check === null || isSaving }>
                        { isSaving ? 'Guardando…' : 'Sí, cerrar' }
                    </Button>
                    <Button variant="ghost" disabled={isSaving} onClick={ () => setStep( closure.start.endsWith( '00:00' ) && closure.end.endsWith( '00:00' ) ? 'days' : 'hours' ) }>← Cambiar</Button>
                </div>
            </div>
        )
    }

    /* 2. Los campos de la opción elegida. Las fechas no pueden ser de antes de hoy (min) */
    return (
        <form className="ClosureForm" onSubmit={goToReview} noValidate>
            <h1 className="PanelPage-title">{ step === 'days' ? 'Cerrar días completos' : 'Cerrar horas de un día' }</h1>

            { step === 'days'
                ? <>
                    <label className="PanelField">
                        <span className="PanelField-label">Primer día cerrado</span>
                        <input className="PanelField-input" type="date" name="firstDay" min={today} value={fields.firstDay} onChange={changeField} />
                    </label>
                    <label className="PanelField">
                        <span className="PanelField-label">Último día cerrado</span>
                        <input className="PanelField-input" type="date" name="lastDay" min={ fields.firstDay || today } value={fields.lastDay} onChange={changeField} />
                    </label>
                </>
                : <>
                    <label className="PanelField">
                        <span className="PanelField-label">Día</span>
                        <input className="PanelField-input" type="date" name="day" min={today} value={fields.day} onChange={changeField} />
                    </label>
                    <label className="PanelField">
                        <span className="PanelField-label">Cerrar desde las</span>
                        <input className="PanelField-input" type="time" name="from" step="900" value={fields.from} onChange={changeField} />
                    </label>
                    <label className="PanelField">
                        <span className="PanelField-label">Volver a abrir a las</span>
                        <input className="PanelField-input" type="time" name="to" step="900" value={fields.to} onChange={changeField} />
                    </label>
                </>
            }

            <label className="PanelField">
                <span className="PanelField-label">Motivo (si quieres)</span>
                <input className="PanelField-input" type="text" name="reason" maxLength={80} placeholder={ step === 'days' ? 'Vacaciones' : 'Cumpleaños de Ana' } value={fields.reason} onChange={changeField} />
            </label>

            {/* El error se anuncia al lector de pantalla en cuanto aparece (role alert) */}
            { error && <p className="PanelLogin-error" role="alert">{error}</p> }

            <div className="ClosureForm-actions">
                <Button type="submit">Siguiente</Button>
                <Button variant="ghost" onClick={ () => chooseType( 'type' ) }>← Atrás</Button>
            </div>
        </form>
    )
}
