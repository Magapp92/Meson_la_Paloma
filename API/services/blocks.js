
/* Bloqueos: los tramos en los que el mesón no acepta reservas por la web (vacaciones, un evento…).
Como en availability.js, son funciones puras: reciben los datos y devuelven un resultado, sin leer la base de datos.
Los momentos se escriben como texto 'AAAA-MM-DD HH:MM' en hora de Madrid, igual que start y end de cada bloqueo
(models/schemas.js). Con ese formato se comparan con < y > como si fueran números: el orden del texto es el orden en el tiempo */
const { BOOKING_RULES } = require( './booking-rules' )
const { toMinutes, parseDate, getDaySlots } = require( './availability' )

/* El momento que hay minutes minutos después del inicio del día date, como 'AAAA-MM-DD HH:MM'.
Si los minutos pasan de medianoche, cambia de día: ( '2026-08-10', 1470 ) → '2026-08-11 00:30'.
La cuenta se hace en UTC solo como aritmética, para que la zona horaria del servidor no influya */
const toMoment = ( date, minutes ) => {
    const moment = new Date( parseDate( date ).getTime() + minutes * 60 * 1000 )

    return moment.toISOString().slice( 0, 16 ).replace( 'T', ' ' )
}

/* ¿Choca una reserva con algún bloqueo? Una reserva ocupa el local desde su hora hasta durationMinutes después (90).
Choca si ese tramo pisa el bloqueo aunque sea un minuto: empieza antes de que el bloqueo acabe
y acaba después de que el bloqueo empiece. El final del bloqueo es el primer momento libre:
una reserva que acaba justo cuando empieza el bloqueo, o que empieza justo cuando acaba, no choca.
Ejemplo: con un evento de 17:00 a 23:00, las 15:30 sí valen (acaba a las 17:00) y las 15:45 no (acabaría a las 17:15).
- date 'AAAA-MM-DD', time 'HH:MM': la reserva.
- blocks: los bloqueos, cada uno con start y end.
- durationMinutes (opcional): cuánto dura la reserva; por defecto, la de las reservas web */
const isTimeBlocked = ({ date, time, blocks, durationMinutes = BOOKING_RULES.durationMinutes }) => {
    const start = toMoment( date, toMinutes( time ) )
    const end = toMoment( date, toMinutes( time ) + durationMinutes )

    return blocks.some( block => start < block.end && end > block.start )
}

/* Quita de una lista de días los que están bloqueados del todo: aquellos en los que ninguna hora de entrada se libra
de los bloqueos. Un día con el evento solo por la tarde se queda (a comer sí se puede reservar).
Hoy se mira solo con las horas que aún cumplen la antelación mínima, igual que getOpenDays en availability.js.
- days: los días, 'AAAA-MM-DD' (los de getOpenDays).
- now: el momento actual en Madrid, { date, time }.
- blocks: los bloqueos */
const removeBlockedDays = ({ days, now, blocks }) => {
    if ( blocks.length === 0 ) return days

    const minMinutesToday = toMinutes( now.time ) + BOOKING_RULES.minNoticeMinutes

    return days.filter( date => getDaySlots( date ).some( time =>
        ( date !== now.date || toMinutes( time ) >= minMinutesToday ) && !isTimeBlocked({ date, time, blocks })
    ))
}

module.exports = {
    toMoment,
    isTimeBlocked,
    removeBlockedDays
}
