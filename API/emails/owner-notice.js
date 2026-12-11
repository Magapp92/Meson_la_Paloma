
/* Correo de aviso que recibe la dueña cuando un cliente reserva, cambia o cancela su reserva por la web
(lo que ella hace desde el panel no le manda correo: ya lo sabe). Es una función pura, como los correos del cliente:
recibe los datos y devuelve el asunto y el cuerpo (en HTML y en texto plano). Usa el mismo diseño (layout.js) */
const { STYLES } = require( './styles' )
const { formatLongDate } = require( './format' )
const { RESTAURANT, emailLayout, paragraph, heading, details, detailRow, button } = require( './layout' )

/* Lo que cambia según lo que ha hecho el cliente: el título (y el principio del asunto) y la frase de debajo */
const KINDS = Object.freeze({
    new: { title: 'Nueva reserva', sentence: 'Un cliente ha reservado por la web:' },
    update: { title: 'Reserva cambiada', sentence: 'Un cliente ha cambiado su reserva por la web. Así queda:' },
    cancel: { title: 'Reserva cancelada', sentence: 'Un cliente ha cancelado su reserva por la web:' }
})

/* '4 personas' o '1 persona' */
const toPeople = partySize => `${ partySize } ${ partySize === 1 ? 'persona' : 'personas' }`

/* Monta el correo de aviso a la dueña.
- kind: 'new', 'update' o 'cancel'.
- name, phone, notes: los escribe el cliente; detailRow los escapa en el HTML.
- date 'AAAA-MM-DD', time 'HH:MM', partySize: los datos de la reserva (en un cambio, los nuevos).
- previous (solo en un cambio): { date, time, partySize } de antes, para que vea qué ha cambiado.
- agendaUrl: el enlace a la agenda de ese día en el panel.
Devuelve { subject, html, text } */
const buildOwnerNoticeEmail = ({ kind, name, phone, date, time, partySize, notes, previous, agendaUrl }) => {
    const { title, sentence } = KINDS[ kind ]
    const longDate = formatLongDate( date )
    const hasNotes = typeof notes === 'string' && notes.trim() !== ''
    const before = previous ? `${ formatLongDate( previous.date ) } a las ${ previous.time }, ${ toPeople( previous.partySize ) }` : ''

    const subject = `${ title }: ${ longDate } a las ${ time }`

    /* Los datos, en el mismo orden en el HTML y en el texto plano */
    const rows = [
        [ 'Día', longDate ],
        [ 'Hora', time ],
        [ 'Personas', toPeople( partySize ) ],
        [ 'Nombre', name ],
        [ 'Teléfono', phone ],
        ...( hasNotes ? [ [ 'Notas', notes ] ] : [] ),
        ...( before ? [ [ 'Antes', before ] ] : [] )
    ]

    const html = emailLayout({
        title: subject,
        content: [
            heading( title ),
            paragraph( STYLES.text, sentence ),
            details( rows.map( ([ label, value ]) => detailRow( label, value ) ) ),
            button( agendaUrl, 'Ver la agenda de ese día' )
        ]
    })

    const text = [
        `${ RESTAURANT.name.toUpperCase() }`,
        '',
        title,
        '',
        sentence,
        '',
        ...rows.map( ([ label, value ]) => `${ label }: ${ value }` ),
        '',
        `Ver la agenda de ese día: ${ agendaUrl }`
    ].join( '\n' )

    return { subject, html, text }
}

/* Exportamos el correo para reservation-emails.js */
module.exports = {
    buildOwnerNoticeEmail
}
