
/* Cálculo de las horas libres para reservar. Son funciones puras: reciben los datos (mesas, reservas,
la fecha y la hora de ahora) y devuelven un resultado, sin leer la base de datos ni el reloj.
Así se pueden probar con datos inventados (availability.test.js) */
const { BOOKING_RULES } = require( './booking-rules' )

const MS_PER_DAY = 24 * 60 * 60 * 1000

/* Pasa una hora 'HH:MM' a minutos desde las 00:00: '13:15' → 795 */
const toMinutes = time => {
    const [ hours, minutes ] = time.split( ':' ).map( Number )

    return hours * 60 + minutes
}

/* Pasa minutos desde las 00:00 a una hora 'HH:MM': 795 → '13:15' */
const toTime = minutes => {
    const hours = String( Math.floor( minutes / 60 ) ).padStart( 2, '0' )
    const rest = String( minutes % 60 ).padStart( 2, '0' )

    return `${ hours }:${ rest }`
}

/* Convierte una fecha 'AAAA-MM-DD' en un Date a las 00:00 en hora universal (UTC).
Trabajar en UTC evita que la zona horaria del servidor cambie el día. Si la fecha no existe, null */
const parseDate = date => {
    if ( !/^\d{4}-\d{2}-\d{2}$/.test( date ) ) return null

    const parsed = new Date( `${ date }T00:00:00Z` )

    /* Con un mes o un día imposibles (2026-13-01) new Date da una fecha inválida, y toISOString lanzaría un error */
    if ( isNaN( parsed ) ) return null

    /* new Date acepta fechas imposibles (2026-02-30 pasa a 2 de marzo): las descartamos */
    return parsed.toISOString().startsWith( date ) ? parsed : null
}

/* Días que hay entre dos fechas 'AAAA-MM-DD' (de from a to) */
const daysBetween = ( from, to ) => ( parseDate( to ) - parseDate( from ) ) / MS_PER_DAY

/* Todas las horas de entrada de un día, según los servicios de ese día de la semana.
Un martes: 13:00, 13:15 … 16:00 y 19:00 … 22:00. Un lunes: ninguna */
const getDaySlots = date => {
    const parsed = parseDate( date )
    if ( !parsed ) return []

    const services = BOOKING_RULES.servicesByDay[ parsed.getUTCDay() ]
    const slots = []

    services.forEach( serviceName => {
        const { first, last } = BOOKING_RULES.services[ serviceName ]

        for ( let minutes = toMinutes( first ); minutes <= toMinutes( last ); minutes += BOOKING_RULES.slotMinutes ) {
            slots.push( toTime( minutes ) )
        }
    })

    return slots
}

/* Los minutos en que acaba una reserva: su hora más su duración (60 si no la tiene, como las de la web) */
const toEndMinutes = reservation => toMinutes( reservation.time ) + ( reservation.durationMinutes ?? BOOKING_RULES.durationMinutes )

/* ¿Cabe una reserva nueva en el aforo del local? El aforo es la suma de los asientos de las mesas en uso.
Las reservas no ocupan una mesa concreta, sino personas del aforo: hay que mirar que, sumando a todas las personas
que estén a la vez en el local, no se pase del aforo.
La reserva nueva ocupa de time a time + durationMinutes (60 si no se dice). Dentro de ese tramo, el número de personas solo sube cuando
empieza otra reserva, así que basta con mirarlo al principio del tramo y en cada momento en que empieza otra.
- tables: las mesas. reservations: las reservas del día, con time, partySize y (si la tienen) durationMinutes.
- time, partySize: la reserva nueva.
- durationMinutes (opcional): cuánto dura la nueva; por defecto, los 60 minutos de las reservas web.
  Las que apunta la dueña pueden durar más (una comida de grupo de 3 horas) */
const fitsCapacity = ({ tables, reservations, time, partySize, durationMinutes = BOOKING_RULES.durationMinutes }) => {
    const capacity = tables.filter( table => table.active !== false ).reduce( ( total, table ) => total + table.seats, 0 )
    const start = toMinutes( time )
    const end = start + durationMinutes

    /* Las confirmadas que coinciden en algún momento con la nueva */
    const overlapping = reservations.filter( reservation =>
        reservation.status !== 'cancelled' && toMinutes( reservation.time ) < end && toEndMinutes( reservation ) > start
    )

    /* Los momentos que hay que mirar: el principio y cada vez que empieza otra reserva dentro del tramo */
    const moments = [ start, ...overlapping.map( reservation => toMinutes( reservation.time ) ).filter( minutes => minutes > start ) ]

    return moments.every( moment => {
        const people = overlapping
            .filter( reservation => toMinutes( reservation.time ) <= moment && toEndMinutes( reservation ) > moment )
            .reduce( ( total, reservation ) => total + ( reservation.partySize ?? 0 ), 0 )

        return people + partySize <= capacity
    })
}

/* ¿Se puede reservar todavía esa hora, mirando la antelación? Los días siguientes valen siempre
(el tope de maxDaysAhead se mira aparte). Hoy, las comidas no (sameDayLunch: false) y las cenas solo
si faltan al menos minNoticeMinutes. Las horas 'HH:MM' se comparan como texto: '13:15' < '16:00'.
- date 'AAAA-MM-DD', time 'HH:MM': la hora que se quiere reservar.
- now: el momento actual en Madrid, { date, time } */
const meetsNotice = ({ date, time, now }) => {
    if ( date !== now.date ) return true
    if ( !BOOKING_RULES.sameDayLunch && time <= BOOKING_RULES.services.lunch.last ) return false

    return toMinutes( time ) >= toMinutes( now.time ) + BOOKING_RULES.minNoticeMinutes
}

/* Horas libres para reservar un día con un número de personas.
- tables: las mesas.
- reservations: las reservas de ese día.
- now: el momento actual en Madrid, como { date: 'AAAA-MM-DD', time: 'HH:MM' }.
Devuelve la lista de horas en las que la reserva cabe en el aforo. No busca una mesa concreta: la dueña coloca
y junta las mesas en el momento, así que basta con que haya sitio para esas personas (lo decidió la usuaria) */
const getAvailableTimes = ({ date, partySize, tables, reservations, now }) => {
    /* Fuera de las reglas: ninguna hora */
    if ( partySize < BOOKING_RULES.minPartySize || partySize > BOOKING_RULES.maxPartySize ) return []
    if ( !parseDate( date ) ) return []

    const daysAhead = daysBetween( now.date, date )
    if ( daysAhead < 0 || daysAhead > BOOKING_RULES.maxDaysAhead ) return []

    return getDaySlots( date )
        .filter( time => meetsNotice({ date, time, now }) )
        .filter( time => fitsCapacity({ tables, reservations, time, partySize }) )
}

/* Suma días a una fecha 'AAAA-MM-DD': ( '2026-11-30', 2 ) → '2026-12-02' */
const addDays = ( date, days ) => new Date( parseDate( date ).getTime() + days * MS_PER_DAY ).toISOString().slice( 0, 10 )

/* Días en los que se puede reservar, desde hoy hasta dentro de maxDaysAhead días.
Un día sale si tiene alguna hora de entrada que cumpla la antelación (meetsNotice).
No mira las mesas: eso depende de cuántas personas sean y lo calcula getAvailableTimes */
const getOpenDays = now =>
    Array.from({ length: BOOKING_RULES.maxDaysAhead + 1 }, ( _, index ) => addDays( now.date, index ) )
        .filter( date => getDaySlots( date ).some( time => meetsNotice({ date, time, now }) ) )

module.exports = {
    toMinutes,
    toTime,
    parseDate,
    daysBetween,
    getDaySlots,
    fitsCapacity,
    meetsNotice,
    getAvailableTimes,
    getOpenDays
}
