
'use client'

import { useState } from 'react'
import { Button } from '@components/button/button.jsx'
import { describeClosure } from '@lib/closure-text.js'
import './panel.css'

/* El día de hoy en Madrid, 'AAAA-MM-DD' (el formato sueco, sv-SE, escribe las fechas así) */
const getToday = () => new Date().toLocaleDateString( 'sv-SE', { timeZone: 'Europe/Madrid' } )

/* El día siguiente a 'AAAA-MM-DD' */
const nextDay = date => new Date( Date.parse( `${ date }T00:00:00Z` ) + 24 * 60 * 60 * 1000 ).toISOString().slice( 0, 10 )

/* Formulario para crear un cierre, por pasos, con muy poco en cada pantalla:
1. type: ¿qué quieres cerrar? Días completos o unas horas de un día.
2. days / hours: solo los campos de esa opción y el motivo (opcional).
3. review: el cierre escrito en palabras para comprobarlo.
Es de cliente porque cambia de pantalla sin recargar. Todavía no guarda: eso llega en el paso siguiente */
export const ClosureForm = () => {

    const [ step, setStep ] = useState( 'type' )
    const [ fields, setFields ] = useState({ firstDay: '', lastDay: '', day: '', from: '', to: '', reason: '' })
    const [ error, setError ] = useState( '' )
    const [ closure, setClosure ] = useState( null )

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

    /* Siguiente: comprueba los campos, monta el cierre con la forma de la API y pasa al resumen.
    El final del cierre es el primer momento en que se vuelve a abrir: con días completos, las 00:00 del día
    siguiente al último día cerrado */
    const goToReview = event => {
        event.preventDefault()

        if ( step === 'days' ) {
            if ( !fields.firstDay || !fields.lastDay ) return setError( 'Elige el primer y el último día' )
            if ( fields.lastDay < fields.firstDay ) return setError( 'El último día no puede ser antes del primero' )

            setClosure({ start: `${ fields.firstDay } 00:00`, end: `${ nextDay( fields.lastDay ) } 00:00`, reason: fields.reason.trim() })
        } else {
            if ( !fields.day || !fields.from || !fields.to ) return setError( 'Elige el día y las dos horas' )
            if ( fields.to <= fields.from ) return setError( 'La hora de abrir tiene que ser después de la de cerrar' )

            setClosure({ start: `${ fields.day } ${ fields.from }`, end: `${ fields.day } ${ fields.to }`, reason: fields.reason.trim() })
        }

        setStep( 'review' )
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
                <div className="ClosureForm-actions">
                    <Button variant="ghost" onClick={ () => setStep( closure.start.endsWith( '00:00' ) && closure.end.endsWith( '00:00' ) ? 'days' : 'hours' ) }>← Cambiar</Button>
                </div>
            </div>
        )
    }

    /* 2. Los campos de la opción elegida. Las fechas no pueden ser de antes de hoy (min) */
    return (
        <form className="ClosureForm" onSubmit={goToReview} noValidate>
            <h1 className="PanelPage-title">{ step === 'days' ? 'Días completos' : 'Unas horas de un día' }</h1>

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
