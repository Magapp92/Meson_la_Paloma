
/* Controller de los bloqueos para el panel de la dueña: verlos, crearlos y borrarlos.
Son rutas privadas (/api/admin/…): el router solo las deja pasar con la clave interna, porque solo las llama
el servidor de la web, después de comprobar que la dueña ha entrado en el panel. Nunca el navegador */
const { Block, Reservation } = require( '../models' )
const { parseDate } = require( '../services/availability' )
const { isTimeBlocked } = require( '../services/blocks' )
const { getMadridNow, getStartOfNextDayInMadrid } = require( '../services/madrid-time' )
const { fail } = require( './http' )

/* Largo máximo del motivo: el mismo que pone el schema */
const MAX_REASON_LENGTH = 80

/* ¿Es un momento bien escrito, 'AAAA-MM-DD HH:MM', con una fecha que existe y una hora de 00:00 a 23:59? */
const isValidMoment = value => {
    if ( typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test( value ) ) return false

    const [ date, time ] = value.split( ' ' )
    const [ hours, minutes ] = time.split( ':' ).map( Number )

    return parseDate( date ) !== null && hours < 24 && minutes < 60
}

/* Lo que se devuelve de cada bloqueo: sin los datos internos (expiresAt, fechas de guardado) */
const toPublicBlock = block => ({
    id: String( block._id ),
    start: block.start,
    end: block.end,
    reason: block.reason
})

/* GET /api/admin/blocks
Los bloqueos que aún no han terminado (los ya pasados no le interesan a la dueña), ordenados por cuándo empiezan */
const getBlocks = async ( req, res, next ) => {
    try {
        const now = getMadridNow()
        const blocks = await Block.find({ end: { $gt: `${ now.date } ${ now.time }` } }).lean()

        blocks.sort( ( a, b ) => a.start.localeCompare( b.start ) )

        res.status( 200 ).json({
            message: 'Bloqueos',
            data: blocks.map( toPublicBlock )
        })
    } catch ( error ) {
        next( error )
    }
}

/* POST /api/admin/blocks
Crea un bloqueo con { start, end, reason }. start y end con la forma 'AAAA-MM-DD HH:MM' (hora de Madrid);
end tiene que ser después de start. reason es opcional.
Se borra solo al empezar el día siguiente al de su final (expiresAt, como las reservas) */
const postBlock = async ( req, res, next ) => {
    try {
        const { start, end, reason = '' } = req.body ?? {}

        if ( !isValidMoment( start ) || !isValidMoment( end ) ) return fail( res, 400, 'Las fechas no son válidas' )
        if ( end <= start ) return fail( res, 400, 'El final tiene que ser después del principio' )
        if ( typeof reason !== 'string' || reason.trim().length > MAX_REASON_LENGTH ) {
            return fail( res, 400, `El motivo puede tener como mucho ${ MAX_REASON_LENGTH } letras` )
        }

        const block = await Block.create({
            start,
            end,
            reason: reason.trim(),
            expiresAt: getStartOfNextDayInMadrid( end.slice( 0, 10 ) )
        })

        res.status( 201 ).json({
            message: 'Bloqueo creado',
            data: toPublicBlock( block )
        })
    } catch ( error ) {
        next( error )
    }
}

/* GET /api/admin/blocks/affected?start=AAAA-MM-DD HH:MM&end=AAAA-MM-DD HH:MM
Las reservas confirmadas que caerían dentro de un cierre, antes de crearlo: el panel avisa de ellas
para que la dueña pueda llamar a esos clientes (el cierre no las cancela). Una reserva cuenta si su hora y media
pisa el tramo, con la misma regla que la web (isTimeBlocked). Ordenadas por día y hora.
Devuelve solo lo que hace falta para llamar: nombre, teléfono, día, hora y personas */
const getAffectedReservations = async ( req, res, next ) => {
    try {
        const { start, end } = req.query

        if ( !isValidMoment( start ) || !isValidMoment( end ) ) return fail( res, 400, 'Las fechas no son válidas' )
        if ( end <= start ) return fail( res, 400, 'El final tiene que ser después del principio' )

        /* Las confirmadas de los días del tramo; luego, en memoria, las que de verdad lo pisan */
        const candidates = await Reservation.find(
            { status: 'confirmed', date: { $gte: start.slice( 0, 10 ), $lte: end.slice( 0, 10 ) } },
            { name: 1, phone: 1, date: 1, time: 1, partySize: 1 }
        ).lean()

        const affected = candidates
            .filter( reservation => isTimeBlocked({ date: reservation.date, time: reservation.time, blocks: [ { start, end } ] }) )
            .sort( ( a, b ) => `${ a.date } ${ a.time }`.localeCompare( `${ b.date } ${ b.time }` ) )
            .map( ({ name, phone, date, time, partySize }) => ({ name, phone, date, time, partySize }) )

        res.status( 200 ).json({
            message: 'Reservas dentro del cierre',
            data: affected
        })
    } catch ( error ) {
        next( error )
    }
}

/* DELETE /api/admin/blocks/:id
Borra un bloqueo. Si el id no tiene la forma de los de Mongo (24 cifras hexadecimales) o no existe, 404 */
const deleteBlock = async ( req, res, next ) => {
    try {
        const { id } = req.params
        if ( !/^[0-9a-f]{24}$/i.test( id ) ) return fail( res, 404, 'Ese bloqueo no existe' )

        const { deletedCount } = await Block.deleteOne({ _id: id })
        if ( deletedCount === 0 ) return fail( res, 404, 'Ese bloqueo no existe' )

        res.status( 200 ).json({ message: 'Bloqueo borrado', data: null })
    } catch ( error ) {
        next( error )
    }
}

/* Exportamos los controllers para el router */
module.exports = {
    getBlocks,
    postBlock,
    getAffectedReservations,
    deleteBlock
}
