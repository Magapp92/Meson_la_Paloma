/* Tests del controller de las reservas del panel (la agenda de un día). Se lanzan con npm test.
Usan los dobles de test-helpers/fake-db.js: base en memoria con las mesas de data/tables.js (46 asientos).
La clave interna la comprueba el router (routes/router.js), no el controller: aquí se llama directamente al controller */
const { test, beforeEach } = require( 'node:test' )
const assert = require( 'node:assert/strict' )
const fake = require( '../test-helpers/fake-db' )

/* Los dobles tienen que estar en require.cache antes de cargar el controller */
fake.install()
const { getDayAgenda } = require( './admin-reservations' )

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
