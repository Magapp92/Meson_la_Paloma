
'use client'

import { useState } from 'react'
import { Button } from '@components/button/button.jsx'
import { toWords } from '@lib/closure-text.js'
import { createOwnerReservation, changeReservation } from '@lib/reservation-actions.js'
import './panel.css'

/* Las duraciones que puede elegir la dueña, de la más corta a la más larga. 90 minutos es la de siempre */
const DURATIONS = Object.freeze([
    { minutes: 60, label: '1 hora' },
    { minutes: 90, label: '1 hora y media (lo normal)' },
    { minutes: 120, label: '2 horas' },
    { minutes: 180, label: '3 horas' },
    { minutes: 240, label: '4 horas' }
])

/* ¿Abre el mesón ese día y a esa hora? Los lunes cierra y los domingos solo hay comidas (antes de las 18:00).
Es la misma regla que aplica la API (validateOwnerOpening, en API/services/reservation-validation.js) con el horario
de API/services/booking-rules.js: aquí se repite solo para avisar en la primera pantalla, sin rellenar todo el
formulario en balde. Si cambia el horario del mesón, hay que cambiarlo en los dos sitios; la API es la que manda.
Devuelve el mensaje si está cerrado, o '' si abre */
const getClosedMessage = ( date, time ) => {
    const weekday = new Date( `${ date }T00:00:00Z` ).getUTCDay()

    if ( weekday === 1 ) return 'Los lunes el mesón está cerrado'
    if ( weekday === 0 && time >= '18:00' ) return 'Los domingos por la noche el mesón está cerrado'

    return ''
}

/* La primera letra en mayúscula: 'jueves…' → 'Jueves…' */
const capitalize = text => text.charAt( 0 ).toUpperCase() + text.slice( 1 )

/* Formulario para apuntar una reserva en persona o por teléfono, por pasos, con muy poco en cada pantalla:
1. when: ¿cuándo? El día (puede venir ya puesto) y la hora.
2. howMany: ¿cuántos? Las personas y cuánto tiempo.
3. who: ¿quién? Nombre, teléfono y notas (si quiere).
4. review: ¿la apunto así? El resumen y "Sí, apuntar". Si la API avisa de algo (más gente que sitios, un tramo
   cerrado), se enseña el aviso y el botón pasa a "Sí, apuntar igualmente".
Sirve también para cambiar una reserva: con reservation (la de la agenda), empieza con sus datos puestos y guarda el cambio.
Si es de la web, sigue siendo de 2 a 6 personas y de 1 hora y media, y si cambia el día, la hora o las personas
se avisa de que al cliente le llegará un correo.
Es de cliente porque cambia de pantalla sin recargar */
export const OwnerReservationForm = ({ initialDate = '', reservation = null }) => {

    const isChange = reservation !== null
    const isWeb = isChange && reservation.source !== 'owner'
    const maxPeople = isWeb ? 6 : 50
    const minPeople = isWeb ? 2 : 1

    const [ step, setStep ] = useState( 'when' )
    const [ fields, setFields ] = useState( isChange
        ? {
            date: reservation.date, time: reservation.time, partySize: String( reservation.partySize ),
            durationMinutes: String( reservation.durationMinutes ), name: reservation.name, phone: reservation.phone, notes: reservation.notes
        }
        : { date: initialDate, time: '', partySize: '', durationMinutes: '90', name: '', phone: '', notes: '' }
    )
    const [ error, setError ] = useState( '' )
    const [ warnings, setWarnings ] = useState( [] )
    const [ isSaving, setIsSaving ] = useState( false )

    /* Cada campo cambia su propiedad, y al escribir se quita el error */
    const changeField = event => {
        setFields({ ...fields, [ event.target.name ]: event.target.value })
        setError( '' )
    }

    /* Pasa a otra pantalla, sin errores de antes */
    const goTo = nextStep => {
        setStep( nextStep )
        setError( '' )
    }

    /* Siguiente: comprueba los campos de la pantalla en la que está y pasa a la siguiente */
    const goForward = event => {
        event.preventDefault()

        if ( step === 'when' ) {
            if ( !fields.date || !fields.time ) return setError( 'Elige el día y la hora' )
            const closed = getClosedMessage( fields.date, fields.time )
            if ( closed ) return setError( `${ closed }. Elige otro día u otra hora` )
            return goTo( 'howMany' )
        }

        if ( step === 'howMany' ) {
            const people = Number( fields.partySize )
            if ( !Number.isInteger( people ) || people < minPeople || people > maxPeople ) {
                return setError( `Escribe cuántas personas son (de ${ minPeople } a ${ maxPeople })` )
            }
            return goTo( 'who' )
        }

        if ( fields.name.trim().length < 2 ) return setError( 'Escribe el nombre' )
        if ( fields.phone.replace( /\D/g, '' ).length < 9 ) return setError( 'Escribe un teléfono válido' )
        setWarnings( [] )
        goTo( 'review' )
    }

    /* Sí, apuntar (o cambiar): la envía en el servidor. Si sale bien, la acción lleva a la agenda de ese día y aquí ya no
    vuelve nada. Si la API avisa de algo, se enseñan los avisos; la segunda vez se envía con confirm: true para guardarla igualmente */
    const save = async () => {
        setIsSaving( true )
        setError( '' )

        const send = isChange ? data => changeReservation( reservation.id, data ) : createOwnerReservation
        const result = await send({
            date: fields.date,
            time: fields.time,
            partySize: Number( fields.partySize ),
            durationMinutes: Number( fields.durationMinutes ),
            name: fields.name.trim(),
            phone: fields.phone.trim(),
            notes: fields.notes.trim(),
            confirm: warnings.length > 0
        })

        if ( result?.warnings ) setWarnings( result.warnings )
        if ( result?.error ) setError( result.error )
        setIsSaving( false )
    }

    /* 4. El resumen */
    if ( step === 'review' ) {
        const duration = DURATIONS.find( item => String( item.minutes ) === fields.durationMinutes )?.label.replace( ' (lo normal)', '' )
        /* Si es de la web y cambia el día, la hora o las personas, la API manda al cliente el correo del cambio */
        const sendsEmail = isWeb && ( fields.date !== reservation.date || fields.time !== reservation.time || fields.partySize !== String( reservation.partySize ) )
        const verb = isChange ? 'cambiar' : 'apuntar'

        return (
            <div className="ClosureForm">
                <h1 className="PanelPage-title">{ isChange ? 'La reserva cambiada' : 'La reserva' }</h1>
                <div className="PanelClosure">
                    <p className="PanelClosure-when">{ capitalize( toWords( fields.date ) ) }</p>
                    <p className="PanelClosure-hours">{fields.time} · {fields.partySize} { fields.partySize === '1' ? 'persona' : 'personas' } · {duration}</p>
                    <p className="PanelClosure-when">{fields.name} · {fields.phone}</p>
                    { fields.notes.trim() && <p className="PanelClosure-reason">«{ fields.notes.trim() }»</p> }
                </div>

                {/* Los avisos de la API: la dueña puede apuntarla igualmente */}
                { warnings.length > 0 &&
                    <div className="ClosureForm-warning" role="alert">
                        { warnings.map( warning => <p key={warning} className="ClosureForm-warningTitle">⚠ {warning}</p> ) }
                        <p className="ClosureForm-warningText">Puedes {verb}la igualmente o volver a cambiar algo.</p>
                    </div>
                }

                { sendsEmail && <p className="PanelPage-text">Le llegará un correo avisándole del cambio.</p> }

                { error && <p className="PanelLogin-error" role="alert">{error}</p> }

                <div className="ClosureForm-actions">
                    <Button onClick={save} disabled={isSaving}>
                        { isSaving ? ( isChange ? 'Cambiando…' : 'Apuntando…' ) : warnings.length > 0 ? `Sí, ${ verb } igualmente` : `Sí, ${ verb }` }
                    </Button>
                    <Button variant="ghost" disabled={isSaving} onClick={ () => goTo( 'when' ) }>← Cambiar</Button>
                </div>
            </div>
        )
    }

    /* 1, 2 y 3: los campos de cada pantalla, con Siguiente y Atrás */
    return (
        <form className="ClosureForm" onSubmit={goForward} noValidate>
            { step === 'when' &&
                <>
                    <h1 className="PanelPage-title">¿Cuándo?</h1>
                    <label className="PanelField">
                        <span className="PanelField-label">Día</span>
                        <input className="PanelField-input" type="date" name="date" value={fields.date} onChange={changeField} />
                    </label>
                    <label className="PanelField">
                        <span className="PanelField-label">Hora</span>
                        <input className="PanelField-input" type="time" name="time" step="900" value={fields.time} onChange={changeField} />
                    </label>
                </>
            }

            { step === 'howMany' &&
                <>
                    <h1 className="PanelPage-title">¿Cuántos?</h1>
                    <label className="PanelField">
                        <span className="PanelField-label">Personas</span>
                        <input className="PanelField-input" type="number" name="partySize" min={minPeople} max={maxPeople} inputMode="numeric" value={fields.partySize} onChange={changeField} />
                    </label>
                    {/* Las de la web duran siempre 1 hora y media: no se elige */}
                    { !isWeb &&
                        <label className="PanelField">
                            <span className="PanelField-label">¿Cuánto tiempo?</span>
                            <select className="PanelField-input" name="durationMinutes" value={fields.durationMinutes} onChange={changeField}>
                                { DURATIONS.map( item => <option key={item.minutes} value={item.minutes}>{item.label}</option> ) }
                            </select>
                        </label>
                    }
                </>
            }

            { step === 'who' &&
                <>
                    <h1 className="PanelPage-title">¿Quién?</h1>
                    <label className="PanelField">
                        <span className="PanelField-label">Nombre</span>
                        <input className="PanelField-input" type="text" name="name" maxLength={80} autoComplete="off" value={fields.name} onChange={changeField} />
                    </label>
                    <label className="PanelField">
                        <span className="PanelField-label">Teléfono</span>
                        <input className="PanelField-input" type="tel" name="phone" maxLength={30} autoComplete="off" value={fields.phone} onChange={changeField} />
                    </label>
                    <label className="PanelField">
                        <span className="PanelField-label">Notas (si quieres)</span>
                        <input className="PanelField-input" type="text" name="notes" maxLength={500} placeholder="Una trona, un cumpleaños…" value={fields.notes} onChange={changeField} />
                    </label>
                </>
            }

            {/* El error se anuncia al lector de pantalla en cuanto aparece (role alert) */}
            { error && <p className="PanelLogin-error" role="alert">{error}</p> }

            <div className="ClosureForm-actions">
                <Button type="submit">Siguiente</Button>
                { step !== 'when' &&
                    <Button variant="ghost" onClick={ () => goTo( step === 'who' ? 'howMany' : 'when' ) }>← Atrás</Button>
                }
            </div>
        </form>
    )
}
