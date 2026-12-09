
/* Tests del cálculo de horas libres. Se lanzan con npm test.
Usan las mesas reales (data/tables.js) y reservas inventadas, y fijan "ahora" para que den siempre lo mismo:
miércoles 25 de noviembre de 2026 a las 10:00. El 29 es domingo, el 30 lunes y el 1 de diciembre martes */
const { test } = require( 'node:test' )
const assert = require( 'node:assert/strict' )
const { toMinutes, toTime, parseDate, getDaySlots, pickTable, fitsCapacity, getAvailableTimes, getOpenDays } = require( './availability' )
const { TABLES } = require( '../data/tables' )

const NOW = { date: '2026-11-25', time: '10:00' }

/* Crea una reserva de prueba con lo mínimo que usa el cálculo */
const reservation = ( table, time, status = 'confirmed' ) => ({ table, time, status })

test( 'convierte horas en minutos y al revés', () => {
    assert.equal( toMinutes( '13:15' ), 795 )
    assert.equal( toTime( 795 ), '13:15' )
    assert.equal( toTime( 1320 ), '22:00' )
})

test( 'descarta las fechas mal escritas o que no existen', () => {
    assert.equal( parseDate( '2026-02-30' ), null )
    assert.equal( parseDate( '2026-13-01' ), null )
    assert.equal( parseDate( '30/11/2026' ), null )
    assert.notEqual( parseDate( '2026-12-01' ), null )
})

test( 'un martes hay comidas y cenas, cada 15 minutos, hasta la última hora de entrada', () => {
    const slots = getDaySlots( '2026-12-01' )

    assert.equal( slots.length, 26 )
    assert.equal( slots[ 0 ], '13:00' )
    assert.ok( slots.includes( '16:00' ) )
    assert.ok( !slots.includes( '16:15' ) )
    assert.ok( slots.includes( '19:00' ) )
    assert.equal( slots.at( -1 ), '22:00' )
})

test( 'el domingo solo hay comidas y el lunes nada', () => {
    const sunday = getDaySlots( '2026-11-29' )

    assert.equal( sunday.length, 13 )
    assert.ok( !sunday.includes( '19:00' ) )
    assert.deepEqual( getDaySlots( '2026-11-30' ), [] )
})

test( 'elige la mesa más pequeña que valga', () => {
    const pick = partySize => pickTable({ tables: TABLES, reservations: [], time: '21:00', partySize }).number

    assert.equal( pick( 2 ), 10 )
    assert.equal( pick( 3 ), 1 )
    assert.equal( pick( 5 ), 7 )
})

test( 'si las mesas de su tamaño están ocupadas, da la siguiente más grande', () => {
    const reservations = [ reservation( 10, '21:00' ), reservation( 11, '20:30' ) ]
    const table = pickTable({ tables: TABLES, reservations, time: '21:00', partySize: 2 })

    assert.equal( table.seats, 4 )
})

test( 'una mesa queda ocupada 90 minutos desde la hora de la reserva', () => {
    const reservations = [ reservation( 10, '19:00' ), reservation( 11, '19:00' ) ]
    const pick = time => pickTable({ tables: TABLES, reservations, time, partySize: 2 }).seats

    /* A las 20:00 las dos mesas de 2 siguen ocupadas; a las 20:30 ya están libres */
    assert.equal( pick( '20:00' ), 4 )
    assert.equal( pick( '20:30' ), 2 )
})

test( 'no cuenta las reservas canceladas ni las mesas retiradas', () => {
    const reservations = [ reservation( 10, '21:00', 'cancelled' ) ]
    const tables = TABLES.map( table => table.number === 11 ? { ...table, active: false } : table )

    assert.equal( pickTable({ tables, reservations, time: '21:00', partySize: 2 }).number, 10 )
})

test( 'no da horas para menos de 2 personas ni para más de 6', () => {
    const times = partySize => getAvailableTimes({ date: '2026-12-01', partySize, tables: TABLES, reservations: [], now: NOW })

    assert.deepEqual( times( 1 ), [] )
    assert.deepEqual( times( 7 ), [] )
    assert.equal( times( 6 ).length, 26 )
})

test( 'solo deja reservar hasta 30 días vista y nunca en el pasado', () => {
    const times = date => getAvailableTimes({ date, partySize: 2, tables: TABLES, reservations: [], now: NOW })

    assert.ok( times( '2026-12-25' ).length > 0 )
    assert.deepEqual( times( '2026-12-26' ), [] )
    assert.deepEqual( times( '2026-11-24' ), [] )
})

test( 'hoy, solo las horas que quedan al menos 2 horas por delante', () => {
    const times = time => getAvailableTimes({ date: '2026-11-25', partySize: 2, tables: TABLES, reservations: [], now: { date: '2026-11-25', time } })

    assert.equal( times( '12:00' )[ 0 ], '14:00' )
    assert.deepEqual( times( '20:30' ), [] )
})

test( 'si todas las mesas que valen están ocupadas, esa hora no sale', () => {
    /* Las tres mesas de 6 reservadas a las 21:00: para 6 personas no hay sitio entre las 19:45 y las 22:00 */
    const reservations = [ reservation( 7, '21:00' ), reservation( 8, '21:00' ), reservation( 9, '21:00' ) ]
    const times = getAvailableTimes({ date: '2026-12-01', partySize: 6, tables: TABLES, reservations, now: NOW })

    assert.ok( times.includes( '19:30' ) )
    assert.ok( !times.includes( '19:45' ) )
    assert.ok( !times.includes( '22:00' ) )
    assert.ok( times.includes( '13:00' ) )
})

test( 'los días que abre: de hoy a dentro de 30 días, sin los lunes', () => {
    const days = getOpenDays( NOW )

    assert.equal( days[ 0 ], '2026-11-25' )
    assert.equal( days.at( -1 ), '2026-12-25' )
    assert.ok( !days.includes( '2026-11-30' ) )
    assert.ok( days.includes( '2026-11-29' ) )
    /* 31 fechas menos 4 lunes (30-11, 7-12, 14-12 y 21-12) */
    assert.equal( days.length, 27 )
})

test( 'hoy no sale si ya no queda ninguna hora con 2 horas de antelación', () => {
    assert.equal( getOpenDays({ date: '2026-11-25', time: '21:00' })[ 0 ], '2026-11-26' )
    /* El domingo a las 15:00: la última comida es a las 16:00, a menos de 2 horas */
    assert.equal( getOpenDays({ date: '2026-11-29', time: '15:00' })[ 0 ], '2026-12-01' )
})

/* Una reserva apuntada por la dueña: sin mesa, con sus personas y, si se quiere, otra duración */
const ownerReservation = ( time, partySize, durationMinutes ) => ({ time, partySize, durationMinutes, status: 'confirmed', source: 'owner' })

test( 'aforo: cabe mientras la suma de personas a la vez no pase de los 46 asientos', () => {
    /* Un grupo de 40 a las 21:00: quedan 6 plazas */
    const reservations = [ ownerReservation( '21:00', 40 ) ]

    assert.equal( fitsCapacity({ tables: TABLES, reservations, time: '21:00', partySize: 6 }), true )
    assert.equal( fitsCapacity({ tables: TABLES, reservations, time: '21:00', partySize: 7 }), false )
})

test( 'aforo: cuenta las reservas que coinciden en algún momento, no solo las que empiezan a la vez', () => {
    /* Un grupo de 44 de 20:00 a 21:30: a las 21:00 una reserva de 4 coincide con él media hora */
    const reservations = [ ownerReservation( '20:00', 44 ) ]

    assert.equal( fitsCapacity({ tables: TABLES, reservations, time: '21:00', partySize: 4 }), false )
    /* A las 21:30 el grupo ya se ha ido */
    assert.equal( fitsCapacity({ tables: TABLES, reservations, time: '21:30', partySize: 4 }), true )
})

test( 'aforo: dos reservas que no coinciden entre sí no se suman', () => {
    /* 30 personas de 13:00 a 14:30 y 30 de 14:30 a 16:00: a las 13:45, una reserva de 10 coincide con las dos,
    pero nunca con las dos a la vez (40 personas como mucho) */
    const reservations = [ ownerReservation( '13:00', 30 ), ownerReservation( '14:30', 30 ) ]

    assert.equal( fitsCapacity({ tables: TABLES, reservations, time: '13:45', partySize: 6 }), true )
    assert.equal( fitsCapacity({ tables: TABLES, reservations, time: '13:45', partySize: 17 }), false )
})

test( 'aforo: una reserva más larga ocupa más tiempo y las canceladas no cuentan', () => {
    /* Un grupo de 44 a las 13:00 durante 4 horas: a las 16:00 sigue ocupando */
    assert.equal( fitsCapacity({ tables: TABLES, reservations: [ ownerReservation( '13:00', 44, 240 ) ], time: '16:00', partySize: 4 }), false )
    assert.equal( fitsCapacity({ tables: TABLES, reservations: [ { ...ownerReservation( '13:00', 44, 240 ), status: 'cancelled' } ], time: '16:00', partySize: 4 }), true )
})

test( 'las horas libres quitan las que no caben en el aforo aunque quede mesa', () => {
    /* Un grupo de 44 de la dueña a las 21:00, sin mesa: las mesas siguen libres, pero no caben 4 personas más */
    const times = getAvailableTimes({ date: '2026-12-01', partySize: 4, tables: TABLES, reservations: [ ownerReservation( '21:00', 44 ) ], now: NOW })

    assert.ok( times.includes( '19:30' ) )
    assert.ok( !times.includes( '19:45' ) )
    assert.ok( !times.includes( '22:00' ) )
    assert.ok( times.includes( '13:00' ) )
})
test( 'aforo: una reserva nueva más larga coincide con más reservas', () => {
    /* Un grupo de 44 a las 16:00: una reserva de 4 a las 13:30 de 90 minutos acaba a las 15:00 y cabe;
    si dura 3 horas, llega hasta las 16:30 y ya no cabe */
    const reservations = [ ownerReservation( '16:00', 44 ) ]

    assert.equal( fitsCapacity({ tables: TABLES, reservations, time: '13:30', partySize: 4 }), true )
    assert.equal( fitsCapacity({ tables: TABLES, reservations, time: '13:30', partySize: 4, durationMinutes: 180 }), false )
})