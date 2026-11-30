
/* Test del límite de peticiones al crear reservas. Se lanza con npm test.
Monta una mini API de Express solo con el limitador y un handler de prueba (no crea reservas ni manda correos)
y la arranca en un puerto libre de este mismo ordenador (listen( 0 )): las peticiones no salen a la red */
const { test, after } = require( 'node:test' )
const assert = require( 'node:assert/strict' )
const express = require( 'express' )
const { createReservationLimiter, readLimiter, isInternalRequest } = require( './rate-limit' )

/* La clave interna de los tests (la de verdad está en el .env y nunca sale en los tests) */
const INTERNAL_KEY = 'clave-de-prueba-1234567890'
process.env.INTERNAL_API_KEY = INTERNAL_KEY

const app = express()
app.post( '/reservations', createReservationLimiter, ( req, res ) => res.status( 201 ).json({ message: 'ok', data: null }) )
app.get( '/read', readLimiter, ( req, res ) => res.json({ message: 'ok', data: null }) )

const server = app.listen( 0 )
after( () => server.close() )

test( 'crear reserva: las 10 primeras pasan y a partir de la 11 responde 429', async () => {
    const url = `http://localhost:${ server.address().port }/reservations`

    for ( let i = 1; i <= 10; i++ ) {
        const response = await fetch( url, { method: 'POST' } )
        assert.equal( response.status, 201, `la petición ${ i } debería pasar` )
    }

    for ( let i = 11; i <= 12; i++ ) {
        const response = await fetch( url, { method: 'POST' } )
        assert.equal( response.status, 429, `la petición ${ i } debería quedar bloqueada` )
        assert.deepEqual( await response.json(), {
            message: 'Has hecho demasiadas reservas seguidas. Inténtalo más tarde o llámanos',
            data: null
        })
        /* Cabeceras estándar sí, las antiguas X-RateLimit-* no */
        assert.ok( response.headers.get( 'ratelimit' ) )
        assert.equal( response.headers.get( 'x-ratelimit-limit' ), null )
    }
})

/* Una petición falsa con solo lo que mira isInternalRequest: la cabecera */
const requestWithKey = key => ({ get: name => name === 'x-internal-key' ? key : undefined })

test( 'isInternalRequest: solo con la clave exacta', () => {
    assert.equal( isInternalRequest( requestWithKey( INTERNAL_KEY ) ), true )
    assert.equal( isInternalRequest( requestWithKey( undefined ) ), false )
    assert.equal( isInternalRequest( requestWithKey( '' ) ), false )
    assert.equal( isInternalRequest( requestWithKey( 'otra-clave-de-prueba-12345' ) ), false )
    assert.equal( isInternalRequest( requestWithKey( 'corta' ) ), false )
})

test( 'isInternalRequest: sin clave configurada en la API, nada es interno', () => {
    delete process.env.INTERNAL_API_KEY
    try {
        assert.equal( isInternalRequest( requestWithKey( INTERNAL_KEY ) ), false )
        assert.equal( isInternalRequest( requestWithKey( '' ) ), false )
    } finally {
        process.env.INTERNAL_API_KEY = INTERNAL_KEY
    }
})

test( 'lecturas: con la clave interna no cuentan en el límite; sin ella, a partir de la 121 responde 429', async () => {
    const url = `http://localhost:${ server.address().port }/read`

    for ( let i = 1; i <= 120; i++ ) {
        const response = await fetch( url )
        assert.equal( response.status, 200, `la petición ${ i } debería pasar` )
    }

    const blocked = await fetch( url )
    assert.equal( blocked.status, 429 )

    /* Desde la misma IP, pero con la clave: pasa */
    const internal = await fetch( url, { headers: { 'X-Internal-Key': INTERNAL_KEY } } )
    assert.equal( internal.status, 200 )

    /* Con una clave equivocada sigue bloqueada */
    const wrong = await fetch( url, { headers: { 'X-Internal-Key': 'otra-clave-de-prueba-12345' } } )
    assert.equal( wrong.status, 429 )
})
