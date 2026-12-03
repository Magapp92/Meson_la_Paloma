/* Tests del controller de los bloqueos del panel (verlos, crearlos y borrarlos). Se lanzan con npm test.
Usan los dobles de test-helpers/fake-db.js: base en memoria y "ahora" fijo, miércoles 25 de noviembre de 2026 a las 10:00.
La clave interna la comprueba el router (routes/router.js), no el controller: aquí se llama directamente al controller */
const { test, describe, beforeEach } = require( 'node:test' )
const assert = require( 'node:assert/strict' )
const fake = require( '../test-helpers/fake-db' )

/* Los dobles tienen que estar en require.cache antes de cargar el controller */
fake.install()
const { getBlocks, postBlock, deleteBlock } = require( './blocks' )

beforeEach( () => {
    fake.resetDb()
})

describe( 'GET /api/admin/blocks (getBlocks)', () => {

    test( 'devuelve los que aún no han terminado, ordenados por cuándo empiezan, sin datos internos', async () => {
        fake.insertBlock({ start: '2026-12-20 00:00', end: '2026-12-27 00:00', reason: 'Vacaciones', expiresAt: new Date() })
        fake.insertBlock({ start: '2026-12-05 17:00', end: '2026-12-05 23:00', reason: 'Evento', expiresAt: new Date() })
        /* Ya terminó (ayer): no sale */
        fake.insertBlock({ start: '2026-11-24 17:00', end: '2026-11-24 23:00', expiresAt: new Date() })

        const { res } = await fake.callHandler( getBlocks )

        assert.equal( res.statusCode, 200 )
        assert.deepEqual( res.body.data.map( block => block.reason ), [ 'Evento', 'Vacaciones' ] )
        assert.deepEqual( Object.keys( res.body.data[ 0 ] ).sort(), [ 'end', 'id', 'reason', 'start' ] )
    })
})

describe( 'POST /api/admin/blocks (postBlock)', () => {

    test( 'crea el bloqueo con su borrado automático y lo devuelve', async () => {
        const { res } = await fake.callHandler( postBlock, {
            body: { start: '2026-12-20 00:00', end: '2026-12-27 00:00', reason: '  Vacaciones  ' }
        })

        assert.equal( res.statusCode, 201 )
        assert.equal( res.body.data.reason, 'Vacaciones' )
        assert.equal( fake.store.blocks.length, 1 )
        /* Se borra al empezar en Madrid el día siguiente al del final: el 28 a las 00:00 (23:00 del 27 en hora universal) */
        assert.equal( fake.store.blocks[ 0 ].expiresAt.toISOString(), '2026-12-27T23:00:00.000Z' )
    })

    test( 'el motivo es opcional', async () => {
        const { res } = await fake.callHandler( postBlock, { body: { start: '2026-12-05 17:00', end: '2026-12-05 23:00' } })

        assert.equal( res.statusCode, 201 )
        assert.equal( res.body.data.reason, '' )
    })

    test( 'con fechas mal escritas o imposibles responde 400 y no guarda nada', async () => {
        for ( const body of [
            {},
            { start: '05/12/2026 17:00', end: '2026-12-05 23:00' },
            { start: '2026-02-30 17:00', end: '2026-03-01 00:00' },
            { start: '2026-12-05 25:00', end: '2026-12-06 00:00' }
        ] ) {
            const { res } = await fake.callHandler( postBlock, { body } )
            assert.equal( res.statusCode, 400 )
            assert.equal( res.body.message, 'Las fechas no son válidas' )
        }
        assert.equal( fake.store.blocks.length, 0 )
    })

    test( 'si el final no es después del principio responde 400', async () => {
        const { res } = await fake.callHandler( postBlock, { body: { start: '2026-12-05 23:00', end: '2026-12-05 17:00' } })

        assert.equal( res.statusCode, 400 )
        assert.equal( res.body.message, 'El final tiene que ser después del principio' )
    })

    test( 'un motivo de más de 80 letras responde 400', async () => {
        const { res } = await fake.callHandler( postBlock, {
            body: { start: '2026-12-05 17:00', end: '2026-12-05 23:00', reason: 'a'.repeat( 81 ) }
        })

        assert.equal( res.statusCode, 400 )
    })
})

describe( 'DELETE /api/admin/blocks/:id (deleteBlock)', () => {

    test( 'borra el bloqueo', async () => {
        const block = fake.insertBlock({ start: '2026-12-05 17:00', end: '2026-12-05 23:00', expiresAt: new Date() })

        const { res } = await fake.callHandler( deleteBlock, { params: { id: block._id } })

        assert.equal( res.statusCode, 200 )
        assert.equal( fake.store.blocks.length, 0 )
    })

    test( 'con un id que no existe o mal escrito responde 404', async () => {
        for ( const id of [ 'f'.repeat( 24 ), 'abc' ] ) {
            const { res } = await fake.callHandler( deleteBlock, { params: { id } })
            assert.equal( res.statusCode, 404 )
            assert.equal( res.body.message, 'Ese bloqueo no existe' )
        }
    })
})
