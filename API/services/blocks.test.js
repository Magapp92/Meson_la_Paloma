/* Tests de los bloqueos (services/blocks.js). Se lanzan con npm test.
No usan la base de datos: los bloqueos son datos inventados, con start y end como en la base */
const { test, describe } = require( 'node:test' )
const assert = require( 'node:assert/strict' )
const { toMoment, isTimeBlocked, removeBlockedDays } = require( './blocks' )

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
        /* Las 16:15 acabarían a las 17:15: pisa el evento */
        assert.equal( isTimeBlocked({ date: '2026-11-14', time: '16:15', blocks: [ EVENT ] }), true )
        assert.equal( isTimeBlocked({ date: '2026-11-14', time: '20:00', blocks: [ EVENT ] }), true )
    })

    test( 'evento de 17:00 a 23:00: acabar justo cuando empieza, o empezar justo cuando acaba, sí vale', () => {
        /* Las 16:00 acaban a las 17:00, justo al empezar el evento */
        assert.equal( isTimeBlocked({ date: '2026-11-14', time: '16:00', blocks: [ EVENT ] }), false )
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
        /* A las 14:00, con 60 minutos acaba a las 15:00; con 4 horas acabaría a las 18:00, ya dentro del evento */
        assert.equal( isTimeBlocked({ date: '2026-11-14', time: '14:00', blocks: [ EVENT ] }), false )
        assert.equal( isTimeBlocked({ date: '2026-11-14', time: '14:00', blocks: [ EVENT ], durationMinutes: 240 }), true )
    })
})

describe( 'removeBlockedDays', () => {

    /* "Ahora": sábado 8 de agosto de 2026 a las 10:00 de Madrid */
    const NOW = { date: '2026-08-08', time: '10:00' }

    test( 'sin bloqueos, devuelve los mismos días', () => {
        const days = [ '2026-08-09', '2026-08-11' ]

        assert.deepEqual( removeBlockedDays({ days, now: NOW, blocks: [] }), days )
    })

    test( 'quita los días de unas vacaciones y deja los de antes y después', () => {
        /* El 9 es domingo (abre a comer), el 10 lunes (cierra), del 11 al 25 vacaciones, el 26 miércoles abre */
        const days = [ '2026-08-09', '2026-08-11', '2026-08-18', '2026-08-25', '2026-08-26' ]

        assert.deepEqual( removeBlockedDays({ days, now: NOW, blocks: [ HOLIDAYS ] }), [ '2026-08-09', '2026-08-26' ] )
    })

    test( 'un evento solo por la tarde no quita el día: a comer se puede reservar', () => {
        assert.deepEqual( removeBlockedDays({ days: [ '2026-11-14' ], now: NOW, blocks: [ EVENT ] }), [ '2026-11-14' ] )
    })

    test( 'un día bloqueado desde la hora de comer hasta el cierre sí se quita', () => {
        const allDay = { start: '2026-11-14 12:00', end: '2026-11-15 00:00' }

        assert.deepEqual( removeBlockedDays({ days: [ '2026-11-14' ], now: NOW, blocks: [ allDay ] }), [] )
    })

    test( 'hoy se quita si las horas que quedan (con la antelación) están todas bloqueadas', () => {
        /* Hoy martes 1 de septiembre a las 16:00: las comidas de hoy ya no se reservan y, con 4 horas de antelación,
        solo quedan las cenas de 20:00 a 22:00. Un bloqueo desde las 19:30 las tapa */
        const now = { date: '2026-09-01', time: '16:00' }
        const evening = { start: '2026-09-01 19:30', end: '2026-09-01 23:30' }

        assert.deepEqual( removeBlockedDays({ days: [ '2026-09-01' ], now, blocks: [ evening ] }), [] )
    })
})
