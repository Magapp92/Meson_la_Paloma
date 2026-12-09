/* Tests del controller de las reservas del panel (la agenda de un día). Se lanzan con npm test.
Usan los dobles de test-helpers/fake-db.js: base en memoria con las mesas de data/tables.js (46 asientos).
La clave interna la comprueba el router (routes/router.js), no el controller: aquí se llama directamente al controller */
const { test, beforeEach } = require( 'node:test' )
const assert = require( 'node:assert/strict' )
const fake = require( '../test-helpers/fake-db' )

/* Los dobles tienen que estar en require.cache antes de cargar el controller */
fake.install()
const { getDayAgenda, postOwnerReservation, updateOwnerReservation, cancelOwnerReservation } = require( './admin-reservations' )

/* El remitente y la web, para los correos de cancelación */
process.env.SITE_URL = 'http://localhost:3000'
process.env.MAIL_FROM = 'meson@ejemplo.es'

const askAgenda = date => fake.callHandler( getDayAgenda, { query: { date } })

beforeEach( () => {
    fake.resetDb()
})

test( 'devuelve las reservas confirmadas del día, ordenadas por hora, con los datos para llamar', async () => {
    fake.insertReservation({ date: '2026-12-01', time: '21:00', partySize: 4, name: 'Luis', phone: '611111111', email: 'luis@ejemplo.es', table: 1, token: 'A'.repeat( 32 ) })
    fake.insertReservation({ date: '2026-12-01', time: '13:30', partySize: 12, name: 'Comida de Ana', phone: '622222222', source: 'owner', durationMinutes: 180, token: 'B'.repeat( 32 ) })
    /* Cancelada y de otro día: no salen */
    fake.insertReservation({ date: '2026-12-01', time: '20:00', partySize: 2, name: 'Pepe', phone: '633333333', table: 10, status: 'cancelled', token: 'C'.repeat( 32 ) })
    fake.insertReservation({ date: '2026-12-02', time: '21:00', partySize: 2, name: 'Eva', phone: '644444444', table: 10, token: 'D'.repeat( 32 ) })

    const { res, error } = await askAgenda( '2026-12-01' )

    assert.equal( error, null )
    assert.equal( res.statusCode, 200 )
    const { reservations } = res.body.data
    assert.deepEqual( reservations.map( reservation => reservation.name ), [ 'Comida de Ana', 'Luis' ] )
    assert.deepEqual( reservations[ 0 ], {
        id: reservations[ 0 ].id, time: '13:30', durationMinutes: 180, partySize: 12, name: 'Comida de Ana',
        phone: '622222222', email: '', notes: '', source: 'owner', table: null
    })
    /* Las de la web, sin source ni durationMinutes guardados, salen como web y de 90 minutos */
    assert.equal( reservations[ 1 ].source, 'web' )
    assert.equal( reservations[ 1 ].durationMinutes, 90 )
    /* Nunca el código secreto */
    assert.equal( 'token' in reservations[ 1 ], false )
})

test( 'devuelve el aforo y los cierres que pisan el día', async () => {
    fake.insertBlock({ start: '2026-12-01 17:00', end: '2026-12-01 23:00', reason: 'Evento' })
    fake.insertBlock({ start: '2026-12-05 00:00', end: '2026-12-06 00:00', reason: 'Otro día' })

    const { res } = await askAgenda( '2026-12-01' )

    assert.equal( res.body.data.capacity, 46 )
    assert.deepEqual( res.body.data.blocks, [ { start: '2026-12-01 17:00', end: '2026-12-01 23:00', reason: 'Evento' } ] )
})

test( 'un día sin reservas devuelve la lista vacía', async () => {
    const { res } = await askAgenda( '2026-12-01' )

    assert.deepEqual( res.body.data.reservations, [] )
})

test( 'con la fecha mal escrita o que no existe responde 400', async () => {
    for ( const date of [ undefined, '01/12/2026', '2026-02-30' ] ) {
        const { res } = await askAgenda( date )
        assert.equal( res.statusCode, 400 )
    }
})

/* ---------- Apuntar una reserva en persona (postOwnerReservation) ---------- */

/* Una reserva en persona: un grupo de 12 el sábado 5 de diciembre a las 13:30, sin correo */
const ownerBody = ( overrides = {} ) => ({ date: '2026-12-05', time: '13:30', partySize: 12, name: 'Comida de Ana', phone: '600 123 456', ...overrides })

const postOwner = body => fake.callHandler( postOwnerReservation, { body } )

test( 'apunta la reserva como de la dueña, sin mesa ni correo, con su duración, y no manda correos', async () => {
    fake.resetMailer()
    const { res } = await postOwner( ownerBody({ durationMinutes: 180, notes: 'Cumpleaños' }) )

    assert.equal( res.statusCode, 201 )
    assert.equal( res.body.message, 'Reserva apuntada' )
    assert.equal( res.body.data.source, 'owner' )
    assert.equal( res.body.data.durationMinutes, 180 )
    const saved = fake.store.reservations[ 0 ]
    assert.equal( saved.source, 'owner' )
    assert.equal( saved.table, undefined )
    assert.equal( saved.email, undefined )
    assert.ok( saved.token )
    assert.ok( saved.expiresAt instanceof Date )
    assert.equal( fake.mailer.calls.length, 0 )
})

test( 'sin duración, 90 minutos', async () => {
    const { res } = await postOwner( ownerBody() )

    assert.equal( res.body.data.durationMinutes, 90 )
})

test( 'con datos mal escritos responde 400 y no guarda nada', async () => {
    const { res } = await postOwner( ownerBody({ partySize: 60 }) )

    assert.equal( res.statusCode, 400 )
    assert.equal( res.body.message, 'Las personas tienen que ser entre 1 y 50' )
    assert.equal( fake.store.reservations.length, 0 )
})

test( 'un lunes responde 400 «Los lunes el mesón está cerrado» y no guarda, ni confirmando', async () => {
    for ( const confirm of [ undefined, true ] ) {
        const { res } = await postOwner( ownerBody({ date: '2026-12-07', confirm }) )

        assert.equal( res.statusCode, 400 )
        assert.equal( res.body.message, 'Los lunes el mesón está cerrado' )
    }
    assert.equal( fake.store.reservations.length, 0 )
})

test( 'si se pasa del aforo avisa (409) y no guarda; con confirm: true la apunta', async () => {
    fake.insertReservation({ date: '2026-12-05', time: '13:00', partySize: 40, name: 'Otro grupo', phone: '611111111', source: 'owner', token: 'E'.repeat( 32 ) })

    const asked = await postOwner( ownerBody() )
    assert.equal( asked.res.statusCode, 409 )
    assert.deepEqual( asked.res.body.data.warnings, [ 'Con esta reserva habría más gente que sitios (46) en algún momento.' ] )
    assert.equal( fake.store.reservations.length, 1 )

    const confirmed = await postOwner( ownerBody({ confirm: true }) )
    assert.equal( confirmed.res.statusCode, 201 )
    assert.equal( fake.store.reservations.length, 2 )
})

test( 'si cae dentro de un cierre avisa con su motivo', async () => {
    fake.insertBlock({ start: '2026-12-05 12:00', end: '2026-12-05 18:00', reason: 'Evento' })

    const { res } = await postOwner( ownerBody() )

    assert.equal( res.statusCode, 409 )
    assert.deepEqual( res.body.data.warnings, [ 'Ese tiempo está cerrado: «Evento».' ] )
})

test( 'con los dos avisos los devuelve juntos', async () => {
    fake.insertReservation({ date: '2026-12-05', time: '13:00', partySize: 40, name: 'Otro grupo', phone: '611111111', source: 'owner', token: 'F'.repeat( 32 ) })
    fake.insertBlock({ start: '2026-12-05 12:00', end: '2026-12-05 18:00' })

    const { res } = await postOwner( ownerBody() )

    assert.equal( res.body.data.warnings.length, 2 )
    assert.equal( res.body.data.warnings[ 1 ], 'Ese tiempo está cerrado.' )
})
/* ---------- Cancelar desde el panel (cancelOwnerReservation) ---------- */

const cancel = id => fake.callHandler( cancelOwnerReservation, { params: { id } })

test( 'cancela una reserva de la web y el cliente recibe el correo de cancelación con la anulación del calendario', async () => {
    fake.resetMailer()
    const reservation = fake.insertReservation({ date: '2026-12-05', time: '21:00', partySize: 4, name: 'Luis', phone: '611111111', email: 'luis@ejemplo.es', table: 1, token: 'H'.repeat( 32 ) })

    const { res } = await cancel( reservation._id )

    assert.equal( res.statusCode, 200 )
    assert.equal( res.body.message, 'Reserva cancelada' )
    assert.equal( fake.store.reservations[ 0 ].status, 'cancelled' )
    assert.equal( fake.mailer.calls.length, 1 )
    assert.equal( fake.mailer.calls[ 0 ].to.email, 'luis@ejemplo.es' )
    assert.ok( fake.mailer.calls[ 0 ].attachments[ 0 ].content.includes( 'METHOD:CANCEL' ) )
})

test( 'cancela una reserva apuntada por la dueña sin mandar ningún correo, aunque tenga correo', async () => {
    fake.resetMailer()
    const reservation = fake.insertReservation({ date: '2026-12-05', time: '13:30', partySize: 12, name: 'Ana', phone: '600123456', email: 'ana@ejemplo.es', source: 'owner', token: 'I'.repeat( 32 ) })

    const { res } = await cancel( reservation._id )

    assert.equal( res.statusCode, 200 )
    assert.equal( fake.store.reservations[ 0 ].status, 'cancelled' )
    assert.equal( fake.mailer.calls.length, 0 )
})

test( 'si ya estaba cancelada responde igual y no vuelve a mandar el correo', async () => {
    fake.resetMailer()
    const reservation = fake.insertReservation({ date: '2026-12-05', time: '21:00', partySize: 4, name: 'Luis', phone: '611111111', email: 'luis@ejemplo.es', table: 1, status: 'cancelled', token: 'J'.repeat( 32 ) })

    const { res } = await cancel( reservation._id )

    assert.equal( res.statusCode, 200 )
    assert.equal( fake.mailer.calls.length, 0 )
})

test( 'con un id que no existe o mal escrito responde 404', async () => {
    for ( const id of [ 'f'.repeat( 24 ), 'abc' ] ) {
        const { res } = await cancel( id )
        assert.equal( res.statusCode, 404 )
        assert.equal( res.body.message, 'Esa reserva no existe' )
    }
})
/* ---------- Cambiar desde el panel (updateOwnerReservation) ---------- */

const update = ( id, body ) => fake.callHandler( updateOwnerReservation, { params: { id }, body } )

/* Una reserva apuntada por la dueña: 12 personas el sábado 5 a las 13:30 */
const storedOwnerReservation = ( overrides = {} ) => fake.insertReservation({
    date: '2026-12-05', time: '13:30', partySize: 12, durationMinutes: 90, name: 'Comida de Ana', phone: '600123456',
    source: 'owner', token: 'K'.repeat( 32 ), ...overrides
})

test( 'cambia día, hora, personas, duración y notas de una reserva de la dueña', async () => {
    const reservation = storedOwnerReservation()

    const { res } = await update( reservation._id, ownerBody({ date: '2026-12-12', time: '14:00', partySize: 15, durationMinutes: 180, notes: 'Tarta' }) )

    assert.equal( res.statusCode, 200 )
    assert.equal( res.body.message, 'Reserva cambiada' )
    const saved = fake.store.reservations[ 0 ]
    assert.equal( saved.date, '2026-12-12' )
    assert.equal( saved.time, '14:00' )
    assert.equal( saved.partySize, 15 )
    assert.equal( saved.durationMinutes, 180 )
    assert.equal( saved.notes, 'Tarta' )
})

test( 'al cambiar no choca consigo misma en el aforo', async () => {
    /* 44 personas: si se contara a sí misma, con 45 se pasaría (89 de 46) */
    const reservation = storedOwnerReservation({ partySize: 44 })

    const { res } = await update( reservation._id, ownerBody({ partySize: 45 }) )

    assert.equal( res.statusCode, 200 )
})

test( 'avisa del aforo con las demás reservas y, confirmando, la cambia', async () => {
    fake.insertReservation({ date: '2026-12-05', time: '13:00', partySize: 40, name: 'Otro grupo', phone: '611111111', source: 'owner', token: 'L'.repeat( 32 ) })
    const reservation = storedOwnerReservation({ partySize: 4 })

    const asked = await update( reservation._id, ownerBody({ partySize: 10 }) )
    assert.equal( asked.res.statusCode, 409 )
    assert.equal( asked.res.body.data.warnings.length, 1 )

    const confirmed = await update( reservation._id, ownerBody({ partySize: 10, confirm: true }) )
    assert.equal( confirmed.res.statusCode, 200 )
})

test( 'un lunes, una cancelada o una que no existe no se cambian', async () => {
    const owner = storedOwnerReservation()
    assert.equal( ( await update( owner._id, ownerBody({ date: '2026-12-07' }) ) ).res.statusCode, 400 )

    const cancelled = storedOwnerReservation({ status: 'cancelled', token: 'M'.repeat( 32 ) })
    assert.equal( ( await update( cancelled._id, ownerBody() ) ).res.body.message, 'Esa reserva está cancelada' )

    assert.equal( ( await update( 'f'.repeat( 24 ), ownerBody() ) ).res.statusCode, 404 )
})

/* Una reserva de la web: 4 personas el sábado 5 a las 21:00 en la mesa 1, con el recordatorio ya enviado */
const storedWebReservation = ( overrides = {} ) => fake.insertReservation({
    date: '2026-12-05', time: '21:00', partySize: 4, name: 'Luis', phone: '611111111', email: 'luis@ejemplo.es',
    table: 1, reminderSent: true, token: 'N'.repeat( 32 ), ...overrides
})
const webBody = ( overrides = {} ) => ownerBody({ time: '21:00', partySize: 4, name: 'Luis', phone: '611111111', ...overrides })

test( 'cambia una de la web a otra hora con mesa libre: guarda la mesa, 90 minutos, y el cliente recibe «Reserva modificada»', async () => {
    fake.resetMailer()
    const reservation = storedWebReservation()

    const { res } = await update( reservation._id, webBody({ time: '13:30', partySize: 5, durationMinutes: 180 }) )

    assert.equal( res.statusCode, 200 )
    const saved = fake.store.reservations[ 0 ]
    assert.equal( saved.time, '13:30' )
    assert.equal( saved.partySize, 5 )
    assert.equal( saved.table, 7 )
    assert.equal( saved.durationMinutes, 90 )
    assert.equal( saved.reminderSent, false )
    assert.equal( fake.mailer.calls.length, 1 )
    assert.equal( fake.mailer.calls[ 0 ].to.email, 'luis@ejemplo.es' )
    assert.ok( fake.mailer.calls[ 0 ].attachments[ 0 ].content.includes( 'METHOD:REQUEST' ) )
})

test( 'si no queda mesa para la web responde 409, sin confirmar, sin cambiar nada ni mandar correo', async () => {
    fake.resetMailer()
    const reservation = storedWebReservation()
    for ( const [ table, letter ] of [ [ 7, 'P' ], [ 8, 'Q' ], [ 9, 'R' ] ] ) {
        fake.insertReservation({ date: '2026-12-05', time: '21:00', partySize: 6, name: 'Otro', phone: '622222222', email: 'otro@ejemplo.es', table, token: letter.repeat( 32 ) })
    }

    for ( const confirm of [ undefined, true ] ) {
        const { res } = await update( reservation._id, webBody({ partySize: 6, confirm }) )
        assert.equal( res.statusCode, 409 )
        assert.equal( res.body.message, 'No hay ninguna mesa libre a esa hora para 6 personas' )
    }
    assert.equal( fake.store.reservations[ 0 ].partySize, 4 )
    assert.equal( fake.store.reservations[ 0 ].table, 1 )
    assert.equal( fake.mailer.calls.length, 0 )
})

test( 'una de la web sigue siendo de 2 a 6 personas', async () => {
    const reservation = storedWebReservation()

    const { res } = await update( reservation._id, webBody({ partySize: 7 }) )

    assert.equal( res.statusCode, 400 )
    assert.equal( res.body.message, 'Las reservas de la web son de 2 a 6 personas' )
})

test( 'si en una de la web solo cambia el teléfono, se queda en su mesa y no se manda correo', async () => {
    fake.resetMailer()
    const reservation = storedWebReservation()

    const { res } = await update( reservation._id, webBody({ phone: '699999999' }) )

    assert.equal( res.statusCode, 200 )
    assert.equal( fake.store.reservations[ 0 ].phone, '699999999' )
    assert.equal( fake.store.reservations[ 0 ].table, 1 )
    assert.equal( fake.store.reservations[ 0 ].reminderSent, true )
    assert.equal( fake.mailer.calls.length, 0 )
})