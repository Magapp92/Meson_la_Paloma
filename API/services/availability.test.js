
/* Tests del cálculo de horas libres. Se lanzan con npm test.
Usan las mesas reales (data/tables.js) y reservas inventadas, y fijan "ahora" para que den siempre lo mismo:
miércoles 25 de noviembre de 2026 a las 10:00. El 29 es domingo, el 30 lunes y el 1 de diciembre martes */
const { test } = require( 'node:test' )
const assert = require( 'node:assert/strict' )
const { toMinutes, toTime, parseDate, getDaySlots, fitsCapacity, getAvailableTimes, getOpenDays } = require( './availability' )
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

test( 'hoy no se reservan comidas, y las cenas solo con 4 horas por delante', () => {
    const times = time => getAvailableTimes({ date: '2026-11-25', partySize: 2, tables: TABLES, reservations: [], now: { date: '2026-11-25', time } })

    /* A las 10:00 las comidas de hoy ya no salen, aunque falten 3 horas: la primera es la primera cena */
    assert.equal( times( '10:00' )[ 0 ], '19:00' )
    assert.equal( times( '16:00' )[ 0 ], '20:00' )
    assert.deepEqual( times( '18:30' ), [] )
    /* Mañana, las comidas sí */
    assert.equal( getAvailableTimes({ date: '2026-11-26', partySize: 2, tables: TABLES, reservations: [], now: { date: '2026-11-25', time: '21:00' } })[ 0 ], '13:00' )
})

test( 'aunque no quede una mesa suelta de su tamaño, si cabe en el aforo esa hora sale (se juntan mesas)', () => {
    /* Tres reservas de 6 a las 21:00 (18 personas de 25): ninguna mesa de 5 vale para 6, pero juntando mesas caben */
    const reservations = [ 7, 8, 9 ].map( table => ({ ...reservation( table, '21:00' ), partySize: 6 }) )
    const times = getAvailableTimes({ date: '2026-12-01', partySize: 6, tables: TABLES, reservations, now: NOW })

    assert.ok( times.includes( '21:00' ) )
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

test( 'hoy no sale si ya no queda ninguna hora con la antelación', () => {
    assert.equal( getOpenDays({ date: '2026-11-25', time: '21:00' })[ 0 ], '2026-11-26' )
    /* El domingo solo hay comidas, y las de hoy ya no se reservan: aunque sean las 10:00, el primer día es el martes */
    assert.equal( getOpenDays({ date: '2026-11-29', time: '10:00' })[ 0 ], '2026-12-01' )
})

/* Una reserva apuntada por la dueña: sin mesa, con sus personas y, si se quiere, otra duración */
const ownerReservation = ( time, partySize, durationMinutes ) => ({ time, partySize, durationMinutes, status: 'confirmed', source: 'owner' })

test( 'aforo: cabe mientras la suma de personas a la vez no pase de los 25 asientos', () => {
    /* Un grupo de 19 a las 21:00: quedan 6 plazas */
    const reservations = [ ownerReservation( '21:00', 19 ) ]

    assert.equal( fitsCapacity({ tables: TABLES, reservations, time: '21:00', partySize: 6 }), true )
    assert.equal( fitsCapacity({ tables: TABLES, reservations, time: '21:00', partySize: 7 }), false )
})

test( 'aforo: cuenta las reservas que coinciden en algún momento, no solo las que empiezan a la vez', () => {
    /* Un grupo de 22 de 20:30 a 21:30: a las 21:00 una reserva de 4 coincide con él media hora */
    const reservations = [ ownerReservation( '20:30', 22 ) ]

    assert.equal( fitsCapacity({ tables: TABLES, reservations, time: '21:00', partySize: 4 }), false )
    /* A las 21:30 el grupo ya se ha ido */
    assert.equal( fitsCapacity({ tables: TABLES, reservations, time: '21:30', partySize: 4 }), true )
})

test( 'aforo: dos reservas que no coinciden entre sí no se suman', () => {
    /* 15 personas de 13:00 a 14:00 y 15 de 14:00 a 15:00: a las 13:45, una reserva de 10 coincide con las dos,
    pero nunca con las dos a la vez (25 personas como mucho) */
    const reservations = [ ownerReservation( '13:00', 15 ), ownerReservation( '14:00', 15 ) ]

    assert.equal( fitsCapacity({ tables: TABLES, reservations, time: '13:45', partySize: 6 }), true )
    assert.equal( fitsCapacity({ tables: TABLES, reservations, time: '13:45', partySize: 11 }), false )
})

test( 'aforo: una reserva más larga ocupa más tiempo y las canceladas no cuentan', () => {
    /* Un grupo de 22 a las 13:00 durante 4 horas: a las 16:00 sigue ocupando */
    assert.equal( fitsCapacity({ tables: TABLES, reservations: [ ownerReservation( '13:00', 22, 240 ) ], time: '16:00', partySize: 4 }), false )
    assert.equal( fitsCapacity({ tables: TABLES, reservations: [ { ...ownerReservation( '13:00', 22, 240 ), status: 'cancelled' } ], time: '16:00', partySize: 4 }), true )
})

test( 'las horas libres quitan las que no caben en el aforo', () => {
    /* Un grupo de 22 a las 21:00: no caben 4 personas más entre las 20:15 y las 21:45 */
    const times = getAvailableTimes({ date: '2026-12-01', partySize: 4, tables: TABLES, reservations: [ ownerReservation( '21:00', 22 ) ], now: NOW })

    assert.ok( times.includes( '20:00' ) )
    assert.ok( !times.includes( '20:15' ) )
    assert.ok( !times.includes( '21:45' ) )
    assert.ok( times.includes( '22:00' ) )
    assert.ok( times.includes( '13:00' ) )
})
test( 'aforo: una reserva nueva más larga coincide con más reservas', () => {
    /* Un grupo de 22 a las 16:00: una reserva de 4 a las 13:30 de 60 minutos acaba a las 14:30 y cabe;
    si dura 3 horas, llega hasta las 16:30 y ya no cabe */
    const reservations = [ ownerReservation( '16:00', 22 ) ]

    assert.equal( fitsCapacity({ tables: TABLES, reservations, time: '13:30', partySize: 4 }), true )
    assert.equal( fitsCapacity({ tables: TABLES, reservations, time: '13:30', partySize: 4, durationMinutes: 180 }), false )
})