
/* Controlador de la disponibilidad: qué horas quedan libres un día para un número de personas */
const { Table, Reservation, Block } = require( '../models' )
const { getAvailableTimes, getOpenDays } = require( '../services/availability' )
const { toMoment, isTimeBlocked, removeBlockedDays } = require( '../services/blocks' )
const { getMadridNow } = require( '../services/madrid-time' )
const { TOKEN_PATTERN, validateDate, validatePartySize } = require( '../services/reservation-validation' )
const { fail } = require( './http' )

/* GET /api/availability?date=AAAA-MM-DD&partySize=4&exclude=CODIGO
Devuelve { date, partySize, times }: times es la lista de horas libres ('13:00', '13:15'…).
exclude (opcional) es el código de una reserva que se está modificando: esa reserva no cuenta como ocupada.
Si no, al cambiar de 4 a 5 personas a la misma hora, su propia mesa la bloquearía.
Si el código no tiene la forma de siempre o no es de ninguna reserva de ese día, se ignora */
const getAvailability = async ( req, res, next ) => {
    try {
        const { date, exclude } = req.query
        const partySize = Number( req.query.partySize )

        /* Comprobamos los parámetros antes de ir a la base de datos, con los mismos mensajes que al reservar: si faltan o están mal, 400 */
        const error = validateDate( date ) || validatePartySize( partySize )
        if ( error ) return fail( res, 400, error )

        /* Pedimos a la vez las mesas en uso, las reservas confirmadas de ese día y los bloqueos que pisan ese día
        (empiezan antes de que acabe y acaban después de que empiece).
        lean() devuelve objetos sencillos, más rápidos, porque solo los vamos a leer.
        De cada reserva, la mesa y la hora (para las mesas libres), las personas y la duración (para el aforo)
        y el código, para poder quitar la reserva de exclude sin hacer otra consulta */
        const [ tables, dayReservations, blocks ] = await Promise.all([
            Table.find({ active: true }).lean(),
            Reservation.find({ date, status: 'confirmed' }, { table: 1, time: 1, status: 1, token: 1, partySize: 1, durationMinutes: 1 }).lean(),
            Block.find({ start: { $lt: toMoment( date, 24 * 60 ) }, end: { $gt: toMoment( date, 0 ) } }, { start: 1, end: 1 }).lean()
        ])

        const excludeToken = typeof exclude === 'string' && TOKEN_PATTERN.test( exclude ) ? exclude : null
        const reservations = dayReservations.filter( reservation => !excludeToken || reservation.token !== excludeToken )

        /* Las horas con mesa libre, quitando las que pisarían un bloqueo (services/blocks.js) */
        const times = getAvailableTimes({ date, partySize, tables, reservations, now: getMadridNow() })
            .filter( time => !isTimeBlocked({ date, time, blocks }) )

        res.status( 200 ).json({
            message: `Horas libres el ${ date } para ${ partySize } personas`,
            data: { date, partySize, times }
        })
    } catch ( error ) {
        next( error )
    }
}

/* GET /api/days
Devuelve { days }: los días en los que se puede reservar ('2026-11-25', '2026-11-26'…), en hora de Madrid.
Salen los días abiertos según el horario, menos los que están bloqueados del todo (vacaciones, por ejemplo).
Para eso pide a la base los bloqueos que aún no han terminado */
const getDays = async ( req, res, next ) => {
    try {
        const now = getMadridNow()
        const blocks = await Block.find({ end: { $gt: toMoment( now.date, 0 ) } }, { start: 1, end: 1 }).lean()
        const days = removeBlockedDays({ days: getOpenDays( now ), now, blocks })

        res.status( 200 ).json({
            message: 'Días en los que se puede reservar',
            data: { days }
        })
    } catch ( error ) {
        next( error )
    }
}

/* Exportamos los controllers para el router */
module.exports = {
    getAvailability,
    getDays
}
