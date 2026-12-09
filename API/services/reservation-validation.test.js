
/* Tests de la validación de las reservas. Se lanzan con npm test.
Usan una reserva inventada: martes 1 de diciembre de 2026 a las 21:00, para 4 personas */
const { test } = require( 'node:test' )
const assert = require( 'node:assert/strict' )
const { validatePartySize, validateBooking, validateReservationForm, validateOwnerReservation } = require( './reservation-validation' )

const FORM = {
    date: '2026-12-01',
    time: '21:00',
    partySize: 4,
    name: 'Lucía Pérez',
    phone: '600 123 456',
    email: 'lucia@ejemplo.es'
}

const PARTY_SIZE_ERROR = 'Se reserva para 2 a 6 personas. Para grupos más grandes, llámanos'
const EMAIL_ERROR = 'Escribe un correo válido'

test( 'un formulario correcto no da error', () => {
    assert.equal( validateReservationForm( FORM ), null )
})

test( 'las personas pueden llegar como número o como texto de número', () => {
    for ( const partySize of [ 2, 4, 6, '2', '6', ' 4 ' ] ) {
        assert.equal( validatePartySize( partySize ), null, `${ JSON.stringify( partySize ) } debería valer` )
    }
})

/* Number( [ 4 ] ) da 4: una lista con el número dentro no puede colarse como si fuera el número */
test( 'las personas no valen como lista, objeto, decimal, fuera de rango o vacías', () => {
    for ( const partySize of [ [ 4 ], [ '4' ], { value: 4 }, true, null, undefined, '', 'abc', '4.0', '2.5', 2.5, '1e1', '0x4', 1, 7, '8', NaN ] ) {
        assert.equal( validatePartySize( partySize ), PARTY_SIZE_ERROR, `${ JSON.stringify( partySize ) } no debería valer` )
    }
})

test( 'validateBooking y validateReservationForm rechazan las personas en una lista', () => {
    assert.equal( validateBooking({ date: FORM.date, time: FORM.time, partySize: [ 4 ] }), PARTY_SIZE_ERROR )
    assert.equal( validateReservationForm({ ...FORM, partySize: [ 4 ] }), PARTY_SIZE_ERROR )
    assert.equal( validateReservationForm({ ...FORM, partySize: '4' }), null )
})

test( 'acepta correos normales', () => {
    for ( const email of [ 'lucia@ejemplo.es', 'lucia.perez+reservas@correo.ejemplo.es', ' lucia@ejemplo.es ' ] ) {
        assert.equal( validateReservationForm({ ...FORM, email }), null, `${ email } debería valer` )
    }
})

/* Sin espacios dentro, ni , ; : " < > (podrían añadir otro destinatario), ni caracteres de control */
test( 'rechaza correos con espacios, caracteres especiales o de control', () => {
    const emails = [
        'lucia-ejemplo.es',
        'lucia @ejemplo.es',
        'lucia@ejemplo .es',
        'lucia@ejemplo.es,otro@ejemplo.es',
        'lucia@ejemplo.es;otro@ejemplo.es',
        'lucia:x@ejemplo.es',
        '"lucia"@ejemplo.es',
        'Lucía <lucia@ejemplo.es>',
        'lucia@ejemplo.es\nBcc: otro@ejemplo.es',
        'lucia@ejemplo.es\n',
        'lucia\u0001@ejemplo.es',
        'lucia@ejemplo.es\u2028',
        'lucia\u202E@ejemplo.es',
        'lucia\u00A0@ejemplo.es'
    ]

    for ( const email of emails ) {
        assert.equal( validateReservationForm({ ...FORM, email }), EMAIL_ERROR, `${ JSON.stringify( email ) } no debería valer` )
    }
})

/* Además de los caracteres de control de siempre, los saltos de línea de Unicode y los que cambian la dirección del texto */
test( 'rechaza el nombre con saltos de línea de Unicode o caracteres de dirección del texto', () => {
    for ( const character of [ '\n', '\t', '\u0085', '\u2028', '\u2029', '\u202A', '\u202E', '\u2066', '\u2069' ] ) {
        assert.equal(
            validateReservationForm({ ...FORM, name: `Lucía${ character }Pérez` }),
            'Escribe tu nombre en una sola línea, sin saltos de línea',
            `el carácter ${ JSON.stringify( character ) } no debería valer`
        )
    }
})

test( 'rechaza el teléfono con saltos de línea de Unicode o caracteres de dirección del texto', () => {
    for ( const character of [ '\r', '\u0085', '\u2028', '\u2029', '\u202D', '\u2067' ] ) {
        assert.equal(
            validateReservationForm({ ...FORM, phone: `600 123${ character }456` }),
            'Escribe el teléfono en una sola línea, sin saltos de línea',
            `el carácter ${ JSON.stringify( character ) } no debería valer`
        )
    }
})

/* ---------- Reservas que apunta la dueña (validateOwnerReservation) ---------- */

/* Una reserva en persona correcta: un grupo de 12 el sábado a las 13:30, sin correo */
const ownerForm = ( overrides = {} ) => ({ date: '2026-12-05', time: '13:30', partySize: 12, name: 'Ana', phone: '600 123 456', ...overrides })

test( 'dueña: una reserva correcta no da error, con o sin correo, notas y duración', () => {
    assert.equal( validateOwnerReservation( ownerForm() ), null )
    assert.equal( validateOwnerReservation( ownerForm({ email: 'ana@ejemplo.es', notes: 'Una trona', durationMinutes: 180 }) ), null )
    assert.equal( validateOwnerReservation( ownerForm({ email: '' }) ), null )
})

test( 'dueña: admite lo que la web no deja (1 persona, 50 o una hora fuera de las franjas)', () => {
    assert.equal( validateOwnerReservation( ownerForm({ partySize: 1 }) ), null )
    assert.equal( validateOwnerReservation( ownerForm({ partySize: 50 }) ), null )
    assert.equal( validateOwnerReservation( ownerForm({ time: '18:10' }) ), null )
})

test( 'dueña: los lunes y los domingos por la noche el mesón está cerrado, también para ella', () => {
    /* El 7 de diciembre es lunes y el 6, domingo (el domingo solo hay comidas) */
    assert.equal( validateOwnerReservation( ownerForm({ date: '2026-12-07' }) ), 'Los lunes el mesón está cerrado' )
    assert.equal( validateOwnerReservation( ownerForm({ date: '2026-12-06', time: '21:00' }) ), 'Los domingos por la noche el mesón está cerrado' )
    assert.equal( validateOwnerReservation( ownerForm({ date: '2026-12-06', time: '18:00' }) ), 'Los domingos por la noche el mesón está cerrado' )
    /* El domingo a mediodía sí abre */
    assert.equal( validateOwnerReservation( ownerForm({ date: '2026-12-06', time: '14:00' }) ), null )
})

test( 'dueña: rechaza fechas, horas y personas mal escritas o fuera de rango', () => {
    assert.equal( validateOwnerReservation( ownerForm({ date: '2026-02-30' }) ), 'La fecha no es válida: tiene que ser AAAA-MM-DD' )
    assert.equal( validateOwnerReservation( ownerForm({ time: '24:00' }) ), 'La hora no es válida: tiene que ser HH:MM' )
    assert.equal( validateOwnerReservation( ownerForm({ time: '9:30' }) ), 'La hora no es válida: tiene que ser HH:MM' )
    for ( const partySize of [ 0, 51, 2.5, '12', [ 12 ] ] ) {
        assert.equal( validateOwnerReservation( ownerForm({ partySize }) ), 'Las personas tienen que ser entre 1 y 50' )
    }
})

test( 'dueña: la duración, si viene, entre 15 minutos y 12 horas', () => {
    for ( const durationMinutes of [ 10, 721, 90.5, '90' ] ) {
        assert.equal( validateOwnerReservation( ownerForm({ durationMinutes }) ), 'La duración tiene que ser entre 15 minutos y 12 horas' )
    }
})

test( 'dueña: el nombre y el teléfono son obligatorios, en una línea; el correo, si viene, válido', () => {
    assert.equal( validateOwnerReservation( ownerForm({ name: ' ' }) ), 'Escribe el nombre' )
    assert.equal( validateOwnerReservation( ownerForm({ name: 'Ana\nPérez' }) ), 'Escribe el nombre en una sola línea' )
    assert.equal( validateOwnerReservation( ownerForm({ phone: '600' }) ), 'Escribe un teléfono válido' )
    assert.equal( validateOwnerReservation( ownerForm({ email: 'ana@' }) ), 'El correo no es válido' )
})