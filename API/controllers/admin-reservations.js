
/* Controller de las reservas para el panel de la dueña (la agenda).
Son rutas privadas (/api/admin/…): el router solo las deja pasar con la clave interna, porque solo las llama
el servidor de la web, después de comprobar que la dueña ha entrado en el panel. Nunca el navegador.
Aquí sí se devuelven los datos de contacto: la dueña los necesita para llamar a sus clientes */
const crypto = require( 'node:crypto' )
const { Table, Reservation, Block } = require( '../models' )
const { fitsCapacity, pickTable } = require( '../services/availability' )
const { toMoment, isTimeBlocked } = require( '../services/blocks' )
const { BOOKING_RULES } = require( '../services/booking-rules' )
const { getStartOfNextDayInMadrid } = require( '../services/madrid-time' )
const { validateDate, validateOwnerReservation } = require( '../services/reservation-validation' )
const { sendEmailSafely } = require( '../services/notifications' )
const { getSequence, buildReservationEmail, buildCancellationMessage } = require( '../emails/reservation-emails' )
const { fail } = require( './http' )

const NOT_FOUND_MESSAGE = 'Esa reserva no existe'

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

/* Las mesas en uso, las reservas confirmadas y los cierres de un día: lo que hace falta para los avisos.
excludeId (opcional): una reserva que no se cuenta, la que se está cambiando, para que no choque consigo misma */
const getDayData = ( date, excludeId ) => Promise.all([
    Table.find({ active: true }, { number: 1, seats: 1, active: 1 }).lean(),
    Reservation.find(
        { date, status: 'confirmed', ...( excludeId && { _id: { $ne: excludeId } } ) },
        { time: 1, status: 1, partySize: 1, durationMinutes: 1, table: 1 }
    ).lean(),
    Block.find({ start: { $lt: toMoment( date, 24 * 60 ) }, end: { $gt: toMoment( date, 0 ) } }, { start: 1, end: 1, reason: 1 }).lean()
])

/* Los avisos que se dan a la dueña antes de apuntar o cambiar una reserva (lo decidió la usuaria):
- que habría más gente que sitios en algún momento (el aforo);
- que cae dentro de un cierre que ella misma puso.
Devuelve la lista de frases (vacía si no hay ninguno). excludeId: la reserva que se está cambiando */
const getWarnings = async ({ date, time, partySize, durationMinutes, excludeId }) => {
    const [ tables, reservations, blocks ] = await getDayData( date, excludeId )
    const warnings = []

    if ( !fitsCapacity({ tables, reservations, time, partySize, durationMinutes }) ) {
        const capacity = tables.reduce( ( total, table ) => total + table.seats, 0 )
        warnings.push( `Con esta reserva habría más gente que sitios (${ capacity }) en algún momento.` )
    }

    const block = blocks.find( item => isTimeBlocked({ date, time, durationMinutes, blocks: [ item ] }) )
    if ( block ) {
        warnings.push( block.reason ? `Ese tiempo está cerrado: «${ block.reason }».` : 'Ese tiempo está cerrado.' )
    }

    return warnings
}

/* POST /api/admin/reservations
Apunta una reserva hecha en persona o por teléfono. Recibe { date, time, partySize, durationMinutes?, name, phone,
email?, notes?, confirm? }. La dueña puede apuntar fuera de las reglas de la web, pero antes se le avisa de dos cosas
(lo decidió la usuaria):
- que con esta reserva habría más gente que sitios en algún momento (el aforo);
- que cae dentro de un cierre que ella misma puso.
Si hay avisos y no viene confirm: true, responde 409 con { warnings } (una frase por aviso) y no guarda nada:
el panel se los enseña y, si ella confirma, lo vuelve a enviar con confirm: true.
La reserva se guarda como source 'owner': sin mesa concreta (ocupa personas del aforo), sin aceptación de la privacidad
(se gestiona en persona) y sin correos. Lleva su código secreto y su borrado automático como las demás */
const postOwnerReservation = async ( req, res, next ) => {
    try {
        const body = req.body ?? {}
        const { date, time, partySize, name, phone, email, notes } = body
        const durationMinutes = body.durationMinutes ?? BOOKING_RULES.durationMinutes

        const error = validateOwnerReservation({ date, time, partySize, durationMinutes, name, phone, email, notes })
        if ( error ) return fail( res, 400, error )

        const warnings = await getWarnings({ date, time, partySize, durationMinutes })
        if ( warnings.length > 0 && body.confirm !== true ) {
            return res.status( 409 ).json({ message: 'Revisa estos avisos antes de apuntarla', data: { warnings } })
        }

        const reservation = await Reservation.create({
            source: 'owner',
            date, time, partySize, durationMinutes,
            name, phone,
            email: typeof email === 'string' && email.trim() ? email : undefined,
            notes,
            token: crypto.randomBytes( 24 ).toString( 'base64url' ),
            expiresAt: getStartOfNextDayInMadrid( date )
        })

        res.status( 201 ).json({
            message: 'Reserva apuntada',
            data: toAgendaReservation( reservation )
        })
    } catch ( error ) {
        next( error )
    }
}

/* PATCH /api/admin/reservations/:id
Cambia una reserva desde el panel (la dueña ya ha hablado con el cliente). Recibe los mismos datos que al apuntarla:
{ date, time, partySize, durationMinutes?, name, phone, notes?, confirm? }, con las mismas comprobaciones y los mismos
avisos (aforo y cierre, sin contarse a sí misma). El correo no se cambia aquí.
Las reservas de la web ocupan una mesa concreta y el cliente tiene su correo (lo decidió la usuaria: "solo si hay mesa"):
- siguen siendo de 2 a 6 personas y de 90 minutos (la duración que llegue se ignora);
- si cambian el día, la hora o las personas, tiene que quedar una mesa libre; si no, 409 sin opción de confirmar.
  Con mesa, se guarda la nueva, el recordatorio vuelve a enviarse y el cliente recibe el correo «Reserva modificada»;
- si solo cambian el nombre, el teléfono o las notas, se queda en su mesa y no se manda correo.
- Si no existe, 404; si está cancelada, 409: no se puede cambiar una reserva cancelada */
const updateOwnerReservation = async ( req, res, next ) => {
    try {
        const { id } = req.params
        if ( !/^[0-9a-f]{24}$/i.test( id ) ) return fail( res, 404, NOT_FOUND_MESSAGE )

        const existing = await Reservation.findOne({ _id: id }).lean()
        if ( !existing ) return fail( res, 404, NOT_FOUND_MESSAGE )
        if ( existing.status === 'cancelled' ) return fail( res, 409, 'Esa reserva está cancelada' )

        /* Las reservas de antes no tienen source: son de la web */
        const isWeb = existing.source !== 'owner'
        const body = req.body ?? {}
        const { date, time, partySize, name, phone, notes } = body
        const durationMinutes = isWeb ? BOOKING_RULES.durationMinutes : body.durationMinutes ?? BOOKING_RULES.durationMinutes

        const error = validateOwnerReservation({ date, time, partySize, durationMinutes, name, phone, notes })
        if ( error ) return fail( res, 400, error )

        const { minPartySize, maxPartySize } = BOOKING_RULES
        if ( isWeb && ( partySize < minPartySize || partySize > maxPartySize ) ) {
            return fail( res, 400, `Las reservas de la web son de ${ minPartySize } a ${ maxPartySize } personas` )
        }

        /* Para las de la web: si cambia el día, la hora o las personas, buscamos mesa libre sin contar la suya */
        const movesTable = isWeb && ( date !== existing.date || time !== existing.time || partySize !== existing.partySize )
        let table = existing.table
        if ( movesTable ) {
            const [ tables, reservations ] = await getDayData( date, existing._id )
            const free = pickTable({ tables, reservations, time, partySize })
            if ( !free ) return fail( res, 409, `No hay ninguna mesa libre a esa hora para ${ partySize } personas` )
            table = free.number
        }

        const warnings = await getWarnings({ date, time, partySize, durationMinutes, excludeId: existing._id })
        if ( warnings.length > 0 && body.confirm !== true ) {
            return res.status( 409 ).json({ message: 'Revisa estos avisos antes de cambiarla', data: { warnings } })
        }

        /* Solo si sigue confirmada: si la han cancelado mientras tanto, no se cambia */
        const updated = await Reservation.findOneAndUpdate(
            { _id: existing._id, status: 'confirmed' },
            {
                date, time, partySize, durationMinutes, name, phone, notes: notes ?? '',
                expiresAt: getStartOfNextDayInMadrid( date ),
                ...( movesTable && { table, reminderSent: false } )
            },
            { returnDocument: 'after' }
        ).lean()
        if ( !updated ) return fail( res, 409, 'Esa reserva está cancelada' )

        /* El cliente de la web recibe el correo con el evento de calendario movido. Si falla, el cambio se queda igual */
        if ( movesTable && updated.email ) {
            const { _id } = updated
            await sendEmailSafely(
                () => buildReservationEmail( updated, { isUpdate: true, sequence: getSequence( updated ) } ),
                'reserva modificada desde el panel',
                { _id, date, time }
            )
        }

        res.status( 200 ).json({
            message: 'Reserva cambiada',
            data: toAgendaReservation( updated )
        })
    } catch ( error ) {
        next( error )
    }
}

/* PATCH /api/admin/reservations/:id/cancel
Cancela una reserva desde el panel (la dueña ya ha llamado al cliente). Como al cancelar desde "Mi reserva",
no se borra: cambia su estado a 'cancelled', así deja de ocupar sitio y queda en el historial.
- Si es de la web y tiene correo, el cliente recibe su correo de cancelación (con la anulación del evento de su calendario).
  Si el correo falla, la reserva se queda cancelada igual. Las que apunta la dueña no reciben correos.
- La dueña puede cancelar cualquier reserva, también una que ya ha empezado.
- Si ya estaba cancelada, responde igual que si la hubiera cancelado ahora, sin volver a mandar el correo.
- Si el id no tiene la forma de los de Mongo o no existe, 404 */
const cancelOwnerReservation = async ( req, res, next ) => {
    try {
        const { id } = req.params
        if ( !/^[0-9a-f]{24}$/i.test( id ) ) return fail( res, 404, NOT_FOUND_MESSAGE )

        /* Solo si sigue confirmada: si otra petición la canceló justo antes, no se cancela dos veces ni sale otro correo */
        const cancelled = await Reservation.findOneAndUpdate(
            { _id: id, status: 'confirmed' },
            { status: 'cancelled' },
            { returnDocument: 'after' }
        ).lean()

        if ( !cancelled ) {
            const existing = await Reservation.findOne({ _id: id }).lean()
            if ( !existing ) return fail( res, 404, NOT_FOUND_MESSAGE )

            return res.status( 200 ).json({ message: 'Reserva cancelada', data: toAgendaReservation( existing ) })
        }

        if ( cancelled.source !== 'owner' && cancelled.email ) {
            const { _id, date, time } = cancelled
            await sendEmailSafely( () => buildCancellationMessage( cancelled ), 'cancelación desde el panel', { _id, date, time } )
        }

        res.status( 200 ).json({
            message: 'Reserva cancelada',
            data: toAgendaReservation( cancelled )
        })
    } catch ( error ) {
        next( error )
    }
}

/* Exportamos los controllers para el router */
module.exports = {
    getDayAgenda,
    postOwnerReservation,
    updateOwnerReservation,
    cancelOwnerReservation
}
