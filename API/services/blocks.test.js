/* Tests de los bloqueos (services/blocks.js). Se lanzan con npm test.
No usan la base de datos: los bloqueos son datos inventados, con start y end como en la base */
const { test, describe } = require( 'node:test' )
const assert = require( 'node:assert/strict' )
const { toMoment, isTimeBlocked } = require( './blocks' )

/* Vacaciones del 10 al 25 de agosto: el 26 a las 00:00 se vuelve a abrir */
const HOLIDAYS = { start: '2026-08-10 00:00', end: '2026-08-26 00:00' }

/* Un evento el sábado 14 de noviembre de 17:00 a 23:00 */
const EVENT = { start: '2026-11-14 17:00', end: '2026-11-14 23:00' }

describe( 'toMoment', () => {

    test( 'junta la fecha y los minutos en el formato de los bloqueos', () => {
        assert.equal( toMoment( '2026-08-10', 13 * 60 + 15 ), '2026-08-10 13:15' )
    })

    test( 'si los minutos pasan de medianoche, cambia de día, de mes y de año', () => {
        assert.equal( toMoment( '2026-08-10', 24 * 60 + 30 ), '2026-08-11 00:30' )
        assert.equal( toMoment( '2026-12-31', 24 * 60 ), '2027-01-01 00:00' )
    })
})

describe( 'isTimeBlocked', () => {

    test( 'sin bloqueos, ninguna hora está bloqueada', () => {
        assert.equal( isTimeBlocked({ date: '2026-08-12', time: '13:00', blocks: [] }), false )
    })

    test( 'vacaciones: bloquea el primer día, los del medio y el último, y deja libre el día de después', () => {
        assert.equal( isTimeBlocked({ date: '2026-08-10', time: '13:00', blocks: [ HOLIDAYS ] }), true )
        assert.equal( isTimeBlocked({ date: '2026-08-17', time: '21:00', blocks: [ HOLIDAYS ] }), true )
        assert.equal( isTimeBlocked({ date: '2026-08-25', time: '22:00', blocks: [ HOLIDAYS ] }), true )
        assert.equal( isTimeBlocked({ date: '2026-08-26', time: '13:00', blocks: [ HOLIDAYS ] }), false )
        assert.equal( isTimeBlocked({ date: '2026-08-09', time: '22:00', blocks: [ HOLIDAYS ] }), false )
    })

    test( 'evento de 17:00 a 23:00: una reserva que lo pisaría aunque sea un poco queda bloqueada', () => {
        /* Las 15:45 acabarían a las 17:15: pisa el evento */
        assert.equal( isTimeBlocked({ date: '2026-11-14', time: '15:45', blocks: [ EVENT ] }), true )
        assert.equal( isTimeBlocked({ date: '2026-11-14', time: '20:00', blocks: [ EVENT ] }), true )
    })

    test( 'evento de 17:00 a 23:00: acabar justo cuando empieza, o empezar justo cuando acaba, sí vale', () => {
        /* Las 15:30 acaban a las 17:00, justo al empezar el evento */
        assert.equal( isTimeBlocked({ date: '2026-11-14', time: '15:30', blocks: [ EVENT ] }), false )
        assert.equal( isTimeBlocked({ date: '2026-11-14', time: '13:00', blocks: [ EVENT ] }), false )
        assert.equal( isTimeBlocked({ date: '2026-11-14', time: '23:00', blocks: [ EVENT ] }), false )
    })

    test( 'el evento solo bloquea su día', () => {
        assert.equal( isTimeBlocked({ date: '2026-11-15', time: '20:00', blocks: [ EVENT ] }), false )
    })

    test( 'con varios bloqueos, basta con que choque con uno', () => {
        assert.equal( isTimeBlocked({ date: '2026-11-14', time: '20:00', blocks: [ HOLIDAYS, EVENT ] }), true )
        assert.equal( isTimeBlocked({ date: '2026-08-12', time: '13:00', blocks: [ EVENT, HOLIDAYS ] }), true )
    })

    test( 'una reserva más larga (durationMinutes) llega a pisar un bloqueo que la normal no pisa', () => {
        /* A las 14:00, con 90 minutos acaba a las 15:30; con 4 horas acabaría a las 18:00, ya dentro del evento */
        assert.equal( isTimeBlocked({ date: '2026-11-14', time: '14:00', blocks: [ EVENT ] }), false )
        assert.equal( isTimeBlocked({ date: '2026-11-14', time: '14:00', blocks: [ EVENT ], durationMinutes: 240 }), true )
    })
})
