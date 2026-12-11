/* Tests del correo de aviso a la dueña. Se lanzan con npm test.
Usan una reserva inventada: sábado 12 de diciembre de 2026 a las 21:00, para 4 personas */
const { test } = require( 'node:test' )
const assert = require( 'node:assert/strict' )
const { buildOwnerNoticeEmail } = require( './owner-notice' )

const NOTICE = {
    kind: 'new',
    name: 'Luis',
    phone: '611 111 111',
    date: '2026-12-12',
    time: '21:00',
    partySize: 4,
    notes: '',
    agendaUrl: 'https://mesonlapaloma.es/panel/reservas?dia=2026-12-12'
}

test( 'el asunto dice qué ha pasado, el día y la hora', () => {
    assert.equal( buildOwnerNoticeEmail( NOTICE ).subject, 'Nueva reserva: sábado 12 de diciembre a las 21:00' )
    assert.equal( buildOwnerNoticeEmail({ ...NOTICE, kind: 'update' }).subject, 'Reserva cambiada: sábado 12 de diciembre a las 21:00' )
    assert.equal( buildOwnerNoticeEmail({ ...NOTICE, kind: 'cancel' }).subject, 'Reserva cancelada: sábado 12 de diciembre a las 21:00' )
})

test( 'el html y el texto llevan los datos para llamar y el enlace a la agenda', () => {
    const { html, text } = buildOwnerNoticeEmail( NOTICE )

    for ( const body of [ html, text ] ) {
        assert.ok( body.includes( 'Luis' ) )
        assert.ok( body.includes( '611 111 111' ) )
        assert.ok( body.includes( '4 personas' ) )
        assert.ok( body.includes( NOTICE.agendaUrl ) )
        assert.ok( !body.includes( 'Notas' ) )
        assert.ok( !body.includes( 'Antes' ) )
    }
})

test( 'en un cambio dice cómo era antes, y las notas si las hay', () => {
    const { html, text } = buildOwnerNoticeEmail({
        ...NOTICE, kind: 'update', notes: 'Una trona', previous: { date: '2026-12-11', time: '20:00', partySize: 1 }
    })

    for ( const body of [ html, text ] ) {
        assert.ok( body.includes( 'viernes 11 de diciembre a las 20:00, 1 persona' ) )
        assert.ok( body.includes( 'Una trona' ) )
    }
})

test( 'escapa lo que escribe el cliente', () => {
    const { html } = buildOwnerNoticeEmail({ ...NOTICE, name: '<b>Luis</b>', notes: '<i>x</i>' })

    assert.ok( html.includes( '&lt;b&gt;Luis&lt;/b&gt;' ) )
    assert.ok( !html.includes( '<b>Luis</b>' ) )
    assert.ok( !html.includes( '<i>x</i>' ) )
})
