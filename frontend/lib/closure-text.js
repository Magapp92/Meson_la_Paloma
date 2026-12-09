
/* Cómo se escribe un cierre en palabras, para que la dueña lo entienda sin fechas técnicas.
Lo usan la lista de cierres (views/panel/panel-closures.jsx, en el servidor) y el resumen del formulario
para crear un cierre (en el navegador): por eso está aquí y no dentro de una de las dos */

/* Un día 'AAAA-MM-DD' escrito en palabras: 'sábado 14 de noviembre'.
Se lee en UTC solo como fecha, para que la zona horaria del ordenador no cambie el día.
Intl escribe una coma después del día de la semana ('sábado, 14 de noviembre'): la quitamos, que se lee mejor.
Se exporta también para escribir el día de cada reserva en el aviso del formulario de cierres */
export const toWords = date => new Intl.DateTimeFormat( 'es-ES', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' } )
    .format( new Date( `${ date }T00:00:00Z` ) )
    .replace( ',', '' )

/* El día anterior a 'AAAA-MM-DD' */
const previousDay = date => new Date( Date.parse( `${ date }T00:00:00Z` ) - 24 * 60 * 60 * 1000 ).toISOString().slice( 0, 10 )

/* La primera letra en mayúscula: 'sábado…' → 'Sábado…' */
const capitalize = text => text.charAt( 0 ).toUpperCase() + text.slice( 1 )

/* Cómo se lee un cierre: { when, hours }, dos líneas en palabras.
El final del cierre es el primer momento en que se vuelve a abrir (ver API/models/schemas.js):
- Días completos (empieza y acaba a las 00:00): el último día cerrado es el anterior al final.
  'Del jueves 10 de agosto al martes 25 de agosto' + 'Todo el día', o un solo día + 'Todo el día'.
- Unas horas de un mismo día: 'Sábado 14 de noviembre' + 'De 17:00 a 23:00'.
- Cualquier otro caso: 'Desde el sábado 14 de noviembre a las 17:00' + 'hasta el domingo 15 de noviembre a las 12:00' */
export const describeClosure = ({ start, end }) => {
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
