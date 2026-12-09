
/* Controller de las reservas para el panel de la dueña (la agenda).
Son rutas privadas (/api/admin/…): el router solo las deja pasar con la clave interna, porque solo las llama
el servidor de la web, después de comprobar que la dueña ha entrado en el panel. Nunca el navegador.
Aquí sí se devuelven los datos de contacto: la dueña los necesita para llamar a sus clientes */
const { Table, Reservation, Block } = require( '../models' )
const { toMoment } = require( '../services/blocks' )
const { validateDate } = require( '../services/reservation-validation' )
const { fail } = require( './http' )

/* Lo que ve la dueña de cada reserva en la agenda. Sin el código secreto ni los datos internos.
Las reservas de antes no tienen source ni durationMinutes: cuentan como de la web y de 90 minutos */
const toAgendaReservation = reservation => ({
    id: String( reservation._id ),
    time: reservation.time,
    durationMinutes: reservation.durationMinutes ?? 90,
    partySize: reservation.partySize,
    name: reservation.name,
    phone: reservation.phone,
    email: reservation.email ?? '',
    notes: reservation.notes ?? '',
    source: reservation.source ?? 'web',
    table: reservation.table ?? null
})

/* GET /api/admin/reservations?date=AAAA-MM-DD
La agenda de un día: { date, capacity, reservations, blocks }.
- reservations: las confirmadas de ese día, ordenadas por hora.
- capacity: el aforo, la suma de los asientos de las mesas en uso (para enseñar cuánta gente hay en cada momento).
- blocks: los cierres que pisan ese día, para avisar en la agenda de que está cerrado o de a qué horas.
No mira si el día es pasado ni si el mesón abre: la dueña puede consultar cualquier día */
const getDayAgenda = async ( req, res, next ) => {
    try {
        const { date } = req.query

        const error = validateDate( date )
        if ( error ) return fail( res, 400, error )

        const [ tables, reservations, blocks ] = await Promise.all([
            Table.find({ active: true }, { seats: 1 }).lean(),
            Reservation.find({ date, status: 'confirmed' }).lean(),
            Block.find({ start: { $lt: toMoment( date, 24 * 60 ) }, end: { $gt: toMoment( date, 0 ) } }, { start: 1, end: 1, reason: 1 }).lean()
        ])

        reservations.sort( ( a, b ) => a.time.localeCompare( b.time ) )

        res.status( 200 ).json({
            message: `Agenda del ${ date }`,
            data: {
                date,
                capacity: tables.reduce( ( total, table ) => total + table.seats, 0 ),
                reservations: reservations.map( toAgendaReservation ),
                blocks: blocks.map( block => ({ start: block.start, end: block.end, reason: block.reason ?? '' }) )
            }
        })
    } catch ( error ) {
        next( error )
    }
}

/* Exportamos el controller para el router */
module.exports = {
    getDayAgenda
}
