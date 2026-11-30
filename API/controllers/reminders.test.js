/* Tests del endpoint que lanza los recordatorios (POST /api/reminders/run). No usan MongoDB ni la red:
test-helpers/fake-db.js pone una base en memoria y un envío de correos que solo apunta las llamadas.
Aquí solo se prueba la puerta (la clave) y la respuesta: qué avisos salen lo prueban services/reminders.test.js */
const { test, beforeEach } = require( 'node:test' )
const assert = require( 'node:assert/strict' )
const fake = require( '../test-helpers/fake-db' )

/* Los dobles tienen que estar en require.cache antes de cargar el controller */
fake.install()
const { runReminders } = require( './reminders' )

/* La clave interna de los tests (la de verdad está en el .env y nunca sale en los tests) */
const INTERNAL_KEY = 'clave-de-prueba-1234567890'
process.env.INTERNAL_API_KEY = INTERNAL_KEY
process.env.SITE_URL = 'http://localhost:3000'

/* Una petición falsa con la cabecera X-Internal-Key (o sin ella) */
const requestWithKey = key => ({ get: name => name === 'x-internal-key' ? key : undefined })

beforeEach( () => {
    fake.resetDb()
    fake.resetMailer()
})

test( 'con la clave interna revisa los recordatorios y responde cuántos', async () => {
    const { res, error } = await fake.callHandler( runReminders, requestWithKey( INTERNAL_KEY ) )

    assert.equal( error, null )
    assert.equal( res.statusCode, 200 )
    assert.equal( res.body.message, 'Recordatorios revisados' )
    assert.deepEqual( res.body.data, { sent: 0, skipped: 0, failed: 0 } )
})

test( 'sin la clave o con otra, responde 401 y no envía nada', async () => {
    fake.insertReservation({
        date: '2026-11-26', time: '13:00', partySize: 4, name: 'Lucía Pérez', phone: '600123456',
        email: 'lucia@ejemplo.es', table: 1, token: 'A'.repeat( 32 ),
        createdAt: new Date( '2026-11-20T12:00:00Z' )
    })

    for ( const key of [ undefined, '', 'otra-clave-de-prueba-12345' ] ) {
        const { res } = await fake.callHandler( runReminders, requestWithKey( key ) )

        assert.equal( res.statusCode, 401 )
        assert.deepEqual( res.body, { message: 'No autorizado', data: null } )
    }
    assert.equal( fake.mailer.calls.length, 0 )
})
